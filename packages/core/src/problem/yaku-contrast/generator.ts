import {
  HaiKind,
  type HaiKindId,
  type RuleConfig,
  type Tehai13,
} from "@pai-forge/riichi-mahjong";
import {
  defaultRandomSource,
  randomBool,
  randomChoice,
  randomInt,
  type RandomSource,
} from "../../core/random";
import { scoreYakuIdOfName, type ScoreYakuId } from "../../core/yaku-names";
import { detectAgariTehaiPatterns } from "../../tehai-patterns/registry";
import { retryGenerate } from "../retry-generate";
import { buildScoreQuestion, type RiichiInput } from "../score/build-question";
import type { ScoreQuestion } from "../score/types";
import { generateDoraMarkers } from "../shared/dora-utils";
import { finalizeTehai13, finalizeTehai14 } from "../shared/hand-skeleton";
import { selectBakaze, selectJikaze } from "../shared/kaze-select";
import { buildTenpaiScoreQuestion } from "../tenpai-score/generator";
import type { TenpaiScoreQuestion } from "../tenpai-score/types";

/**
 * 成立する手と成立しない手を見比べて覚える役
 * 対照役
 *
 * 形の条件で決まり、和了牌や雀頭が 1 つ違うだけで付かなくなる役に限る。役牌・対々和の
 * ように「その面子があるか」だけで決まる役は、付かない手が単に別の手になり、
 * 見比べるものが無い。偶然役（嶺上開花など）と役満は形の見極めではない。
 */
export const CONTRAST_YAKU_IDS = [
  "Pinfu",
  "Tanyao",
  "Iipeikou",
  "SanshokuDoujun",
  "Ikkitsuukan",
] as const satisfies readonly ScoreYakuId[];

/** {@link CONTRAST_YAKU_IDS} の役 ID */
export type ContrastYakuId = (typeof CONTRAST_YAKU_IDS)[number];

/** {@link ContrastYakuId} か */
export function isContrastYakuId(id: string): id is ContrastYakuId {
  return CONTRAST_YAKU_IDS.some((yaku) => yaku === id);
}

/**
 * 役が付いたとみなす役 ID。一盃口は上位役の二盃口も含める（二盃口だけが付く手を
 * 「一盃口が付かない手」として出さない。手牌パターンの `kata-iipeikou` と同じ扱い）
 */
const YAKU_GROUPS: Readonly<Record<ContrastYakuId, readonly ScoreYakuId[]>> = {
  Pinfu: ["Pinfu"],
  Tanyao: ["Tanyao"],
  Iipeikou: ["Iipeikou", "Ryanpeikou"],
  SanshokuDoujun: ["SanshokuDoujun"],
  Ikkitsuukan: ["Ikkitsuukan"],
};

/** 和了に対照役が付いているか */
function holdsYaku(
  question: Pick<ScoreQuestion, "yakuDetails">,
  yaku: ContrastYakuId,
): boolean {
  return question.yakuDetails.some((detail) => {
    const id = scoreYakuIdOfName(detail.name);
    return id !== undefined && YAKU_GROUPS[yaku].includes(id);
  });
}

/**
 * 和了 1 つについての、対照役の成立・非成立
 * 役の対照
 */
export interface YakuContrast {
  readonly yaku: ContrastYakuId;
  /** この和了に役が付いているか */
  readonly holds: boolean;
  /**
   * 同じ聴牌形・同じ和了方法で、役の有無がこの和了と逆になる和了牌（牌種 ID の昇順）
   *
   * 付かない和了なら「この牌で和了れば付く」牌、付く和了なら「この牌で和了ると
   * 付かない」牌。役なしでロンできない待ちは除く。
   */
  readonly otherWaits: readonly HaiKindId[];
}

/** 和了形から和了牌を 1 枚抜いた聴牌形（抜けない・成り立たないときは undefined） */
function tenpaiTehaiOf(
  question: Pick<ScoreQuestion, "tehai" | "agariHai">,
): Tehai13 | undefined {
  const { closed, exposed } = question.tehai;
  const index = closed.indexOf(question.agariHai);
  if (index < 0) return undefined;
  return finalizeTehai13(
    closed.filter((_, i) => i !== index),
    exposed,
  );
}

/** 同じ和了方法で、待ちごとの役の有無を分ける */
function splitWaits(
  tenpai: TenpaiScoreQuestion,
  yaku: ContrastYakuId,
  isTsumo: boolean,
) {
  const present: HaiKindId[] = [];
  const absent: HaiKindId[] = [];
  for (const wait of tenpai.waits) {
    const scored = isTsumo ? wait.tsumo : wait.ron;
    if (!scored) continue;
    // 二盃口を一盃口の成立例とも非成立例とも説明しない。
    if (
      yaku === "Iipeikou" &&
      scored.yakuDetails.some(
        ({ name }) => scoreYakuIdOfName(name) === "Ryanpeikou",
      )
    )
      continue;
    (holdsYaku(scored, yaku) ? present : absent).push(wait.agariHai);
  }
  return { present, absent };
}

/**
 * 和了 1 つについて、対照役が付いているかと、待ちが変わると逆になる和了牌を求める
 * 役の対照の導出
 *
 * 出題に印を持たせず和了そのものから導く。保存問題（付く手）にも生成した付かない手にも
 * 同じ説明を出せ、盤面を別の画面へ渡すときに運ぶものが増えない。
 *
 * 聴牌形として組み立てられない和了（待ちが 1 つ・純カラの待ちがある・別の待ちが
 * 採点の対象外など）は `otherWaits` を空にする。和了牌を言えないだけで、役の有無は返す。
 */
export function yakuContrastOfAgari(
  question: Readonly<ScoreQuestion>,
  yaku: ContrastYakuId,
): YakuContrast {
  const holds = holdsYaku(question, yaku);
  const tehai = tenpaiTehaiOf(question);
  const built =
    tehai &&
    buildTenpaiScoreQuestion({
      tehai,
      jikaze: question.jikaze,
      bakaze: question.bakaze,
      doraMarkers: question.doraMarkers,
      riichi:
        question.isRiichi && question.uraDoraMarkers
          ? { uraDoraMarkers: question.uraDoraMarkers }
          : undefined,
      ruleConfig: question.ruleConfig,
    });
  if (!built || built.isErr()) return { yaku, holds, otherWaits: [] };
  const { present, absent } = splitWaits(built.value, yaku, question.isTsumo);
  return {
    yaku,
    holds,
    otherWaits: (holds ? absent : present).filter(
      (hai) => hai !== question.agariHai,
    ),
  };
}

/** 数牌の色の先頭（萬子・筒子・索子の 1） */
const SUIT_BASES = [HaiKind.ManZu1, HaiKind.PinZu1, HaiKind.SouZu1] as const;
type SuitBase = (typeof SUIT_BASES)[number];

/** 色と数（1〜9）から牌種 ID。数牌 27 種の範囲に収まる呼び出しだけをする */
function suited(base: SuitBase, number: number): HaiKindId | undefined {
  const id = base + number - 1;
  return ALL_KINDS.find((kind) => kind === id);
}

const ALL_KINDS: readonly HaiKindId[] = Object.values(HaiKind);
const JIHAI: readonly HaiKindId[] = ALL_KINDS.filter(
  (kind) => kind >= HaiKind.Ton,
);
const SANGENPAI: readonly HaiKindId[] = [
  HaiKind.Haku,
  HaiKind.Hatsu,
  HaiKind.Chun,
];

/** 色と数の列から牌の列にする（範囲外の数があれば undefined） */
function suitedRun(
  base: SuitBase,
  numbers: readonly number[],
): HaiKindId[] | undefined {
  const hais: HaiKindId[] = [];
  for (const number of numbers) {
    const hai = suited(base, number);
    if (hai === undefined) return undefined;
    hais.push(hai);
  }
  return hais;
}

/** 埋め草の面子・雀頭に使ってよい牌の範囲 */
interface FillerRange {
  /** 数牌の最小・最大（断么九の形は 2〜8） */
  readonly min: number;
  readonly max: number;
  readonly jihai: boolean;
  /** 刻子を混ぜる確率 */
  readonly koutsuRate: number;
}

const ANY_FILLER: FillerRange = {
  min: 1,
  max: 9,
  jihai: true,
  koutsuRate: 0.25,
};
const TANYAO_FILLER: FillerRange = {
  min: 2,
  max: 8,
  jihai: false,
  koutsuRate: 0.25,
};
const SHUNTSU_FILLER: FillerRange = {
  min: 1,
  max: 9,
  jihai: false,
  koutsuRate: 0,
};

function fillerSingle(range: FillerRange, rng: RandomSource): HaiKindId {
  if (range.jihai && randomBool(JIHAI.length / ALL_KINDS.length, rng)) {
    return randomChoice(JIHAI, rng);
  }
  const base = randomChoice(SUIT_BASES, rng);
  return suited(base, randomInt(range.min, range.max, rng)) ?? base;
}

function fillerMentsu(range: FillerRange, rng: RandomSource): HaiKindId[] {
  if (randomBool(range.koutsuRate, rng)) {
    const hai = fillerSingle(range, rng);
    return [hai, hai, hai];
  }
  const base = randomChoice(SUIT_BASES, rng);
  const start = randomInt(range.min, range.max - 2, rng);
  return suitedRun(base, [start, start + 1, start + 2]) ?? [];
}

/** 同じ牌が 4 枚を超えず、`spare` の牌は山に 1 枚以上残っているか */
function withinFour(
  hais: readonly HaiKindId[],
  spare: readonly HaiKindId[],
): boolean {
  const count = (kind: HaiKindId) => hais.filter((hai) => hai === kind).length;
  return (
    ALL_KINDS.every((kind) => count(kind) <= 4) &&
    spare.every((kind) => count(kind) <= 3)
  );
}

/** 対照役が付く待ちと付かない待ちを持つ聴牌形の芯（残りは埋め草の面子と雀頭で埋める） */
interface WaitCore {
  readonly hais: readonly HaiKindId[];
  /** 役が付くはずの和了牌と、付かないはずの和了牌（実際の有無は採点で確かめる） */
  readonly waits: readonly HaiKindId[];
  readonly filler: FillerRange;
}

type WaitContrastYakuId = Exclude<ContrastYakuId, "Pinfu">;

/**
 * 役ごとの芯を引く。数の範囲を外した引きは undefined（引き直す）
 * 芯の抽選
 *
 * どれも両面の塔子で待ち、片方の和了牌でだけ役の形が完成する:
 * - 断么九: 23 の 1・4 待ち、78 の 6・9 待ち（1・9 で和了ると么九牌が入る）
 * - 一盃口: 23344 の 2・5 待ち、22334 の 1・4 待ちの形（同じ順子が 2 組になるのは片方）
 * - 三色同順: 2 色で同じ順子を持ち、3 色目を両面で待つ（同じ数の順子になるのは片方）
 * - 一気通貫: 同じ色で 3 つのうち 2 つの順子を持ち、残りを両面で待つ
 */
function drawWaitCore(
  yaku: WaitContrastYakuId,
  rng: RandomSource,
): WaitCore | undefined {
  const base = randomChoice(SUIT_BASES, rng);
  const core = (
    numbers: readonly number[],
    waits: readonly number[],
    filler: FillerRange,
    others: readonly HaiKindId[] = [],
  ): WaitCore | undefined => {
    const hais = suitedRun(base, numbers);
    const waitHais = suitedRun(base, waits);
    return hais && waitHais
      ? { hais: [...hais, ...others], waits: waitHais, filler }
      : undefined;
  };
  switch (yaku) {
    case "Tanyao":
      return randomBool(0.5, rng)
        ? core([2, 3], [1, 4], TANYAO_FILLER)
        : core([7, 8], [6, 9], TANYAO_FILLER);
    case "Iipeikou": {
      const a = randomInt(1, 6, rng);
      return randomBool(0.5, rng)
        ? core([a, a + 1, a + 1, a + 2, a + 2], [a, a + 3], ANY_FILLER)
        : core([a + 1, a + 1, a + 2, a + 2, a + 3], [a, a + 3], ANY_FILLER);
    }
    case "SanshokuDoujun": {
      const n = randomInt(1, 7, rng);
      const others = SUIT_BASES.filter((suit) => suit !== base).flatMap(
        (suit) => suitedRun(suit, [n, n + 1, n + 2]) ?? [],
      );
      return randomBool(0.5, rng)
        ? core([n + 1, n + 2], [n, n + 3], ANY_FILLER, others)
        : core([n, n + 1], [n - 1, n + 2], ANY_FILLER, others);
    }
    case "Ikkitsuukan":
      return randomChoice(
        [
          core([2, 3, 4, 5, 6, 7, 8, 9], [1, 4], ANY_FILLER),
          core([1, 2, 3, 4, 5, 6, 7, 8], [6, 9], ANY_FILLER),
          core([1, 2, 3, 4, 5, 7, 8, 9], [3, 6], ANY_FILLER),
          core([1, 2, 3, 5, 6, 7, 8, 9], [4, 7], ANY_FILLER),
        ],
        rng,
      );
  }
}

/** 芯に埋め草の面子と雀頭を足して 13 枚の聴牌形にする */
function completeWaitCore(
  core: WaitCore,
  rng: RandomSource,
): Tehai13 | undefined {
  const hais = [...core.hais];
  while (hais.length < 11) hais.push(...fillerMentsu(core.filler, rng));
  const pair = fillerSingle(core.filler, rng);
  hais.push(pair, pair);
  if (hais.length !== 13 || !withinFour(hais, core.waits)) return undefined;
  return finalizeTehai13(hais, []);
}

/** 出題する和了を作る局面とルール */
interface Scene {
  readonly jikaze: ReturnType<typeof selectJikaze>;
  readonly bakaze: ReturnType<typeof selectBakaze>;
  readonly ruleConfig: RuleConfig;
  readonly rng: RandomSource;
}

/**
 * 待ちで役の有無が割れる聴牌形から、役が付かない待ちの和了を 1 つ作る
 * 待ち違いの非成立例
 *
 * 芯の狙いどおりに割れたかは採点した結果で確かめる（埋め草とつながって別の待ち・別の
 * 取り方ができることがある）。役が付く待ちが同じ和了方法に 1 つも無い形は出さない
 * （「この牌なら付く」と言えず、見比べる相手が無い）。
 */
function waitNonExample(
  yaku: WaitContrastYakuId,
  scene: Scene,
): ScoreQuestion | undefined {
  const { rng } = scene;
  const core = drawWaitCore(yaku, rng);
  const tehai = core && completeWaitCore(core, rng);
  if (!tehai) return undefined;
  const wantsRiichi = randomBool(0.2, rng);
  const markers = generateDoraMarkers(tehai, wantsRiichi, rng);
  if (!markers) return undefined;
  const build = (riichi: RiichiInput | undefined) =>
    buildTenpaiScoreQuestion({
      tehai,
      jikaze: scene.jikaze,
      bakaze: scene.bakaze,
      doraMarkers: markers.doraMarkers,
      riichi,
      ruleConfig: scene.ruleConfig,
    });
  // 役なしのロン待ちがある形はリーチを立てられない（立直のみの和了は組み立てられない）
  const withRiichi =
    wantsRiichi && markers.uraDoraMarkers
      ? build({ uraDoraMarkers: markers.uraDoraMarkers })
      : undefined;
  const built = withRiichi?.isOk() ? withRiichi : build(undefined);
  if (built.isErr()) return undefined;
  const firstMethod = randomBool(0.5, rng);
  for (const isTsumo of [firstMethod, !firstMethod]) {
    const { present, absent } = splitWaits(built.value, yaku, isTsumo);
    if (present.length === 0) continue;
    const candidates = built.value.waits.flatMap((wait) => {
      const scored = isTsumo ? wait.tsumo : wait.ron;
      return scored && absent.includes(wait.agariHai) ? [scored] : [];
    });
    if (candidates.length > 0) return randomChoice(candidates, rng);
  }
  return undefined;
}

/**
 * 順子 4 組の門前の手で、平和が付かない和了を 1 つ作る
 * 平和の非成立例
 *
 * 平和が崩れる理由を 1 つだけ持たせる: 待ちが両面でない（嵌張・辺張・単騎）か、
 * 雀頭が役牌か。狙いどおりの形かは手牌パターンの「平和にならない順子手」
 * （`pinfu-kuzure`）の判定で確かめる（埋め草とつながって両面にも取れる形は、
 * 高い取り方で平和が付くので捨てる）。
 */
function pinfuNonExample(scene: Scene): ScoreQuestion | undefined {
  const { rng, jikaze, bakaze } = scene;
  const base = randomChoice(SUIT_BASES, rng);
  const hais: HaiKindId[] = [];
  let agariHai: HaiKindId | undefined;
  const plain = () =>
    suited(randomChoice(SUIT_BASES, rng), randomInt(1, 9, rng));
  let pair: HaiKindId | undefined;
  const shape = randomChoice(
    ["kanchan", "penchan", "tanki", "yakuhai"] as const,
    rng,
  );
  switch (shape) {
    case "kanchan": {
      const n = randomInt(1, 7, rng);
      hais.push(...(suitedRun(base, [n, n + 2]) ?? []));
      agariHai = suited(base, n + 1);
      pair = plain();
      break;
    }
    case "penchan": {
      const low = randomBool(0.5, rng);
      hais.push(...(suitedRun(base, low ? [1, 2] : [8, 9]) ?? []));
      agariHai = suited(base, low ? 3 : 7);
      pair = plain();
      break;
    }
    case "tanki": {
      hais.push(...fillerMentsu(SHUNTSU_FILLER, rng));
      agariHai = plain();
      pair = agariHai;
      break;
    }
    case "yakuhai": {
      const n = randomInt(2, 7, rng);
      hais.push(...(suitedRun(base, [n, n + 1]) ?? []));
      agariHai = suited(base, randomBool(0.5, rng) ? n - 1 : n + 2);
      pair = randomChoice([...SANGENPAI, jikaze, bakaze], rng);
      break;
    }
  }
  if (agariHai === undefined || pair === undefined) return undefined;
  // 単騎は雀頭の片方が和了牌。それ以外は雀頭 2 枚を手の内に持つ
  hais.push(...(shape === "tanki" ? [pair] : [pair, pair]));
  while (hais.length < 13) hais.push(...fillerMentsu(SHUNTSU_FILLER, rng));
  if (hais.length !== 13 || !withinFour(hais, [agariHai])) return undefined;
  const tehai = finalizeTehai14([...hais, agariHai], []);
  if (!tehai) return undefined;
  const wantsRiichi = randomBool(0.2, rng);
  const markers = generateDoraMarkers(tehai, wantsRiichi, rng);
  if (!markers) return undefined;
  const build = (isTsumo: boolean, riichi: RiichiInput | undefined) =>
    buildScoreQuestion({
      tehai,
      agariHai,
      isTsumo,
      jikaze,
      bakaze,
      doraMarkers: markers.doraMarkers,
      ruleConfig: scene.ruleConfig,
      riichi,
    });
  const firstMethod = randomBool(0.5, rng);
  for (const isTsumo of [firstMethod, !firstMethod]) {
    // 立直のみの和了は組み立てられないので、リーチ無しで役が付く和了にだけ立てる
    const plainBuilt = build(isTsumo, undefined);
    if (plainBuilt.isErr()) continue;
    const withRiichi =
      wantsRiichi && markers.uraDoraMarkers
        ? build(isTsumo, { uraDoraMarkers: markers.uraDoraMarkers })
        : undefined;
    const question = withRiichi?.isOk() ? withRiichi.value : plainBuilt.value;
    return detectAgariTehaiPatterns(question).some(
      (hit) => hit.key === "pinfu-kuzure",
    )
      ? question
      : undefined;
  }
  return undefined;
}

/**
 * 役の非成立例の生成オプション
 * 非成立例生成オプション
 */
export interface YakuNonExampleOptions {
  readonly ruleConfig: RuleConfig;
  /** 乱数供給源。既定: Math.random */
  readonly rng?: RandomSource;
}

/**
 * 対照役が「付きそうで付かない」和了形の点数計算問題を 1 つ生成する
 * 役の非成立例生成
 *
 * 役別の練習で、役が付く保存問題に混ぜて出す。断么九・一盃口・三色同順・一気通貫は
 * 「別の待ちで和了れば付く」聴牌形の付かない待ち、平和は順子 4 組で平和にならない手。
 * 門前の面子手だけを作る。
 *
 * @design 乱数で引いた手から探さず、形を組み立てる
 * 待ちで三色同順・一気通貫の有無が割れる聴牌形は、聴牌形の生成器 2 万回に 50〜70 回しか
 * 出ない（1 問に数百回の試行。端末の主スレッドで待たせる長さになる）。芯になる塔子と
 * 順子を先に置けば数回で作れる。狙いどおりの形かは必ず採点の結果で確かめるので、
 * 組み立ての規則が役の定義の写しになることはない。
 *
 * @returns 試行を使い切ったら undefined（呼び出し側は混ぜずに出題する）
 */
export function generateYakuNonExample(
  yaku: ContrastYakuId,
  options: YakuNonExampleOptions,
): ScoreQuestion | undefined {
  const rng = options.rng ?? defaultRandomSource;
  return retryGenerate(() => {
    const jikaze = selectJikaze(true, true, rng);
    const scene: Scene = {
      jikaze,
      bakaze: selectBakaze(jikaze, false, rng),
      ruleConfig: options.ruleConfig,
      rng,
    };
    const question =
      yaku === "Pinfu" ? pinfuNonExample(scene) : waitNonExample(yaku, scene);
    // 付かない手として出すので、作った和了に役が付いていないことを最後に確かめる
    return question && !holdsYaku(question, yaku) ? question : undefined;
  }, 50);
}
