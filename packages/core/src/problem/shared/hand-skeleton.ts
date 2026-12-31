import {
  MentsuType,
  sortTehai,
  validateTehai13,
  validateTehai14,
  type CompletedMentsu,
  type HaiKindId,
  type Tehai13,
  type Tehai14,
} from "@pai-forge/riichi-mahjong";
import {
  randomChoice,
  defaultRandomSource,
  type RandomSource,
} from "../../core/random";
import { randomHaiKindId } from "./tile-random";
import type { HaiUsageTracker } from "../../core/hai-tracker";
import type { SanmaRuleId } from "../../rules/sanma";
import {
  createRandomMentsu,
  type MentsuResult,
} from "../mentsu-fu/mentsu-factory";
import type { MentsuWeights } from "./pick-mentsu-type";

/** 面子・雀頭生成のリトライ上限 */
const MAX_RETRY = 50;

/**
 * その面子が副露側（手牌の右に晒される）かどうか
 * 副露判定
 *
 * 鳴いた面子と槓子は晒される。暗槓も4枚を並べて見せるため exposed 扱い。
 * 手牌構築でこの区分を判断する唯一の定義。
 */
export function isExposedMentsu(mentsu: CompletedMentsu): boolean {
  return !!mentsu.furo || mentsu.type === MentsuType.Kantsu;
}

/**
 * 暗牌を理牌して Tehai14 として検証する（不正な手牌は undefined）
 * 手牌確定
 *
 * @param closed - 暗牌（雀頭を含む）。並びは問わず、ここで理牌する（sortTehai）
 * @param exposed - 副露・槓子
 */
export function finalizeTehai14(
  closed: readonly HaiKindId[],
  exposed: readonly CompletedMentsu[],
): Tehai14 | undefined {
  const result = validateTehai14({
    closed: [...closed],
    exposed: [...exposed],
  });
  return result.isErr() ? undefined : sortTehai(result.value);
}

/**
 * 暗牌を理牌して Tehai13 として検証する（不正な手牌は undefined）
 * 聴牌形確定
 *
 * 和了形（{@link finalizeTehai14}）から和了牌を 1 枚抜いた聴牌形を作るときの
 * 入口。ブランド型の手牌を組み立てる場所をこのモジュールに集める。
 *
 * @param closed - 暗牌。並びは問わず、ここで理牌する（sortTehai）
 * @param exposed - 副露・槓子
 */
export function finalizeTehai13(
  closed: readonly HaiKindId[],
  exposed: readonly CompletedMentsu[],
): Tehai13 | undefined {
  const result = validateTehai13({
    closed: [...closed],
    exposed: [...exposed],
  });
  return result.isErr() ? undefined : sortTehai(result.value);
}

/**
 * 面子リストと雀頭から Tehai14 を組み立てる（不正な手牌は undefined）
 * 手牌構築
 *
 * 副露・槓子を exposed、残りと雀頭を closed に振り分けて確定する。
 *
 * @param mentsuList - 生成済みの面子（雀頭は含まない）
 * @param pairTile - 雀頭の牌種
 */
export function buildTehai14(
  mentsuList: readonly MentsuResult[],
  pairTile: HaiKindId,
): Tehai14 | undefined {
  const closed: HaiKindId[] = [pairTile, pairTile];
  const exposed: CompletedMentsu[] = [];

  for (const { mentsu } of mentsuList) {
    if (isExposedMentsu(mentsu)) {
      exposed.push(mentsu);
    } else {
      closed.push(...mentsu.hais);
    }
  }

  return finalizeTehai14(closed, exposed);
}

/**
 * 面子の牌をトラッカーに確保した結果
 * 面子確保結果
 *
 * - `reserved`: すべて確保した
 * - `unavailable`: 残り枚数が足りず、トラッカーは変えていない
 * - `failed`: 確保できると確認した後の `use` が失敗した（起きないはずの失敗）
 */
export type ReserveOutcome = "reserved" | "unavailable" | "failed";

/**
 * 面子の牌をまとめてトラッカーに確保する
 * 面子確保
 *
 * 同じ牌種が複数枚あるとき（刻子・槓子）は枚数をまとめて `canUse` で確かめる。
 * canUse で確保できると確認済みだが、use の Result を捨てると上限超過を
 * 検知できないまま牌が5枚使われた手牌ができてしまう。起きないはずの失敗も
 * 握り潰さず `failed` で返し、呼び出し側が生成そのものを諦める。
 */
export function reserveMentsuHais(
  tracker: HaiUsageTracker,
  hais: readonly HaiKindId[],
): ReserveOutcome {
  const counts = new Map<HaiKindId, number>();
  for (const hai of hais) counts.set(hai, (counts.get(hai) ?? 0) + 1);
  for (const [hai, count] of counts) {
    if (!tracker.canUse(hai, count)) return "unavailable";
  }
  return hais.every((hai) => tracker.use(hai, 1).isOk())
    ? "reserved"
    : "failed";
}

/**
 * 使える面子を所定回数まで引き直して 1 つ確保する。揃わなければ undefined
 * 面子抽選
 */
function drawAvailableMentsu(
  tracker: HaiUsageTracker,
  weights: Readonly<MentsuWeights>,
  rng: RandomSource,
  sanma: SanmaRuleId | undefined,
): MentsuResult | undefined {
  for (let retry = 0; retry < MAX_RETRY; retry++) {
    const result = createRandomMentsu(weights, rng, sanma);
    const outcome = reserveMentsuHais(tracker, result.mentsu.hais);
    if (outcome === "reserved") return result;
    if (outcome === "failed") return undefined;
  }
  return undefined;
}

/**
 * トラッカーで使用可能性を確認しながら、重み付きランダム面子を count 個生成する
 * 面子セット生成
 *
 * 生成に成功した牌はトラッカーに使用登録される。所定回数リトライしても
 * 必要数を揃えられない場合は undefined を返す。
 *
 * @param tracker - 牌の使用状況トラッカー（呼び出し側が用意した同一インスタンスを更新する）
 * @param weights - 面子種別の確率重み
 * @param count - 生成する面子数（既定 4）
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻のルールの名前。省略すると四麻。渡すなら `tracker` も同じ
 *   ルールの卓（`createTableTracker`）から作ったものにする
 */
export function generateMentsuSet(
  tracker: HaiUsageTracker,
  weights: Readonly<MentsuWeights>,
  count = 4,
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuResult[] | undefined {
  const results: MentsuResult[] = [];
  for (let i = 0; i < count; i++) {
    const found = drawAvailableMentsu(tracker, weights, rng, sanma);
    if (!found) return undefined;
    results.push(found);
  }
  return results;
}

/**
 * トラッカーで使用可能な雀頭牌をランダムに1つ選び、2枚使用登録する
 * 雀頭牌生成
 *
 * 三麻の卓に無い牌種（二萬〜八萬）は、トラッカーが使い切った牌として弾く。
 *
 * @param tracker - 牌の使用状況トラッカー（生成成功時に2枚使用登録する）
 * @param rng - 乱数供給源（既定 `Math.random`）
 */
export function generatePairTile(
  tracker: HaiUsageTracker,
  rng: RandomSource = defaultRandomSource,
): HaiKindId | undefined {
  for (let retry = 0; retry < MAX_RETRY; retry++) {
    const t = randomHaiKindId(rng);
    // canUse と use で同じ上限判定を二重に持たない。use は確保できない場合
    // 使用枚数を変えずに Err を返すので、その結果だけで分岐できる。
    if (tracker.use(t, 2).isOk()) return t;
  }
  return undefined;
}

/**
 * 和了牌の候補（雀頭2枚と暗面子の牌）を列挙する
 * 和了牌候補
 *
 * 副露牌は鳴いた時点で確定しており、アンカンは4枚すべて使い切るため、
 * どちらも5枚目以降が存在せず和了牌にはなり得ない。
 */
function agariHaiCandidates(
  mentsuList: readonly MentsuResult[],
  pairTile: HaiKindId,
): HaiKindId[] {
  return [
    pairTile,
    pairTile,
    ...mentsuList
      .filter((r) => !isExposedMentsu(r.mentsu))
      .flatMap((r) => r.mentsu.hais),
  ];
}

/**
 * 和了牌を手牌から選択する
 * 和了牌選択
 *
 * ツモ和了、または和了牌が符に影響しない練習向け。ロン和了の符を問う
 * 出題では {@link pickRonAgariHai} を使うこと。
 *
 * @param mentsuList - 生成済みの面子（雀頭は含まない）
 * @param pairTile - 雀頭の牌種
 * @param rng - 乱数供給源（既定 `Math.random`）
 */
export function pickAgariHai(
  mentsuList: readonly MentsuResult[],
  pairTile: HaiKindId,
  rng: RandomSource = defaultRandomSource,
): HaiKindId {
  return randomChoice(agariHaiCandidates(mentsuList, pairTile), rng);
}

/**
 * ロン和了の和了牌を、符が一意に決まる牌に限って選択する
 * ロン和了牌選択
 *
 * ロンで完成した刻子は明刻として数えるため、同じ牌種が暗刻と暗順子の
 * 両方にある手（例: 二索の暗刻 + 一二三索）でロン牌をその牌種にすると、
 * 「順子を完成させた（暗刻のまま4符）」とも「刻子を完成させた（明刻で2符）」
 * とも読めて正解が定まらない。この曖昧な牌種を候補から外す。
 *
 * 候補が残らない手は出題として成立しないため undefined を返す（呼び出し側は
 * 手牌ごと生成し直す）。曖昧になるのは暗刻の牌種だけで、その牌種は雀頭には
 * 使えない（5枚目になる）ため、実際には雀頭が候補として必ず残る。
 *
 * @param mentsuList - 生成済みの面子（雀頭は含まない）
 * @param pairTile - 雀頭の牌種
 * @param rng - 乱数供給源（既定 `Math.random`）
 */
export function pickRonAgariHai(
  mentsuList: readonly MentsuResult[],
  pairTile: HaiKindId,
  rng: RandomSource = defaultRandomSource,
): HaiKindId | undefined {
  const closedGroups = mentsuList
    .filter((r) => !isExposedMentsu(r.mentsu))
    .map((r) => r.mentsu.hais);

  const ambiguous = new Set<HaiKindId>();
  for (const r of mentsuList) {
    if (r.mentsu.furo || r.mentsu.type !== MentsuType.Koutsu) continue;
    const tile = r.mentsu.hais[0];
    const groups = closedGroups.filter((hais) => hais.includes(tile)).length;
    if (groups > 1) ambiguous.add(tile);
  }

  const candidates = agariHaiCandidates(mentsuList, pairTile).filter(
    (t) => !ambiguous.has(t),
  );
  if (candidates.length === 0) return undefined;
  return randomChoice(candidates, rng);
}
