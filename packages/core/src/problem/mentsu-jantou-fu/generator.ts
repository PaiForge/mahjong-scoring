import {
  MentsuType,
  isYaochu,
  sortBlocksByTehai,
  type HaiKindId,
  type CompletedMentsu,
} from "@pai-forge/riichi-mahjong";
import type { MentsuJantouFuQuestion, MentsuJantouFuItem } from "./types";
import { BAKAZE_OPTIONS } from "../../core/constants";
import {
  randomBool,
  randomChoice,
  defaultRandomSource,
  type RandomSource,
} from "../../core/random";
import type { SanmaRuleId } from "../../rules/sanma";
import {
  calculateMentsuFu,
  isOpenMentsuForFu,
} from "../../core/score-table-math";
import { calculateJantouFu } from "../shared/jantou-fu";
import {
  createTableTracker,
  resolveRenfonpaiAs4Fu,
  sanmaSceneWithoutNukiPei,
  tableJikaze,
} from "../shared/sanma-table";
import { defaultIdGenerator, type IdGenerator } from "../../core/id";
import {
  finalizeTehai14,
  generateMentsuSet,
  generatePairTile,
  pickAgariHai,
  pickRonAgariHai,
} from "../shared/hand-skeleton";

/** 面子と雀頭の符練習用の面子生成重み（20%順子, 50%刻子, 30%槓子） */
const MENTSU_JANTOU_FU_WEIGHTS = { shuntsu: 0.2, koutsu: 0.5 } as const;

/**
 * 手牌のすべての面子と雀頭について、要素ごとの符を問う問題を生成する
 * 面子・雀頭符問題ジェネレータ
 *
 * @param options.renfonpaiAs4Fu - 連風牌の雀頭を4符として扱うか（既定 false=2符）。
 *   三麻では読まない（三麻のルールが決める）
 * @param options.sanma - 三麻で出題するときのルールの名前（既定: 四麻）
 * @param options.idGen - 問題・回答行 ID の採番（既定 crypto.randomUUID）
 * @param options.rng - 乱数供給源（既定 Math.random）
 */
export function generateMentsuJantouFuQuestion(
  options: {
    readonly renfonpaiAs4Fu?: boolean;
    readonly sanma?: SanmaRuleId;
    readonly idGen?: IdGenerator;
    readonly rng?: RandomSource;
  } = {},
): MentsuJantouFuQuestion | undefined {
  const {
    renfonpaiAs4Fu = false,
    sanma,
    idGen = defaultIdGenerator,
    rng = defaultRandomSource,
  } = options;
  const scene = sanmaSceneWithoutNukiPei(sanma);
  const tracker = createTableTracker(scene);

  // 1. 4面子を生成
  const mentsuList = generateMentsuSet(
    tracker,
    MENTSU_JANTOU_FU_WEIGHTS,
    4,
    rng,
    sanma,
  );
  if (!mentsuList) return undefined;

  // 2. コンテキスト生成
  const bakaze = randomChoice(BAKAZE_OPTIONS, rng);
  const jikaze = randomChoice(tableJikaze(sanma), rng);

  // 3. 雀頭を生成
  const headTile = generatePairTile(tracker, rng);
  if (headTile === undefined) return undefined;

  // 4. 和了状況を決める。ロンかツモかで刻子の明暗（＝符）が変わるため、
  //    回答行の符を確定させる前に和了牌と、その置き場所まで決めておく。
  const isTsumo = randomBool(0.5, rng);
  const agariHai = isTsumo
    ? pickAgariHai(mentsuList, headTile, rng)
    : pickRonAgariHai(mentsuList, headTile, rng);
  if (agariHai === undefined) return undefined;
  const agariMentsuIndex = locateAgariMentsu(mentsuList, agariHai);

  // 5. 回答行を作る
  const items: MentsuJantouFuItem[] = mentsuList.map((result, index) => ({
    id: idGen(),
    tiles: [...result.mentsu.hais],
    type: result.mentsu.type,
    fu: mentsuFuInHand(result.mentsu, {
      completedByAgari: index === agariMentsuIndex,
      isTsumo,
    }),
    // 副露しているかどうか（手牌の右に晒して表示するか）。ロンで明刻に
    // なった刻子は符の上では明でも、手牌では暗牌のまま並べる。
    isOpen: !!result.mentsu.furo,
    originalMentsu: result.mentsu,
  }));

  items.push({
    id: idGen(),
    tiles: [headTile, headTile],
    type: "Pair",
    fu: calculateJantouFu(
      headTile,
      bakaze,
      jikaze,
      resolveRenfonpaiAs4Fu(renfonpaiAs4Fu, sanma),
    ),
    isOpen: false,
  });

  // 6. Tehai14 を構築
  const closed: HaiKindId[] = [];
  const exposed: CompletedMentsu[] = [];

  for (const item of items) {
    if (isExposedItem(item) && item.originalMentsu) {
      exposed.push(item.originalMentsu);
    } else {
      closed.push(...item.tiles);
    }
  }

  const tehai = finalizeTehai14(closed, exposed);
  if (tehai === undefined) return undefined;

  // 7. 回答行（items）を手牌の表示順に並べ替える。
  //    手牌は「昇順ソート済みの暗牌 → 副露（右側）」で表示されるため、
  //    暗牌側の面子・雀頭を牌の昇順で、続けて副露を tehai.exposed の順に並べる。
  //    これにより回答行が手牌の左から右の見た目と対応する。
  const orderedItems = sortBlocksByTehai(items, (item) => ({
    hais: item.tiles,
    isExposed: isExposedItem(item),
  }));

  return {
    id: idGen(),
    tehai,
    context: {
      bakaze,
      jikaze,
      agariHai,
      isTsumo,
      ...(scene === undefined ? {} : { sanma: scene }),
    },
    items: orderedItems,
  };
}

/**
 * 和了牌がどの面子を完成させたかを決める
 * 和了面子特定
 *
 * 面子の符に効くのは「ロンで完成した刻子は明刻」の読み替えだけなので、
 * 和了牌を含む手牌の中の刻子があればそれを採る。ロンの和了牌は
 * {@link pickRonAgariHai} が「暗刻と暗順子に跨る牌」を除いて選んでおり、
 * 刻子に入る牌はその刻子にしか入らない（ライブラリの高点法なら順子を
 * 優先するが、ここでは順子との競合が生成時に無い）。刻子に入らない牌は
 * 雀頭か順子で、どちらに入れても面子の符は変わらないため区別しない。
 *
 * @returns 和了牌で完成した面子の位置。雀頭・順子なら undefined
 */
function locateAgariMentsu(
  mentsuList: readonly { readonly mentsu: CompletedMentsu }[],
  agariHai: HaiKindId,
): number | undefined {
  const index = mentsuList.findIndex(
    ({ mentsu }) =>
      mentsu.type === MentsuType.Koutsu &&
      !mentsu.furo &&
      mentsu.hais.includes(agariHai),
  );
  return index === -1 ? undefined : index;
}

/**
 * 和了状況を織り込んだ、その面子の符
 * 面子符（和了状況込み）
 *
 * 面子は和了牌が決まる前に生成されるため、生成時点の符は「ロンで完成した
 * 刻子は明刻」の読み替えを含まない。符を答えさせる以上、ここで取り直す。
 */
function mentsuFuInHand(
  mentsu: CompletedMentsu,
  context: { readonly completedByAgari: boolean; readonly isTsumo: boolean },
): number {
  if (mentsu.type === MentsuType.Shuntsu) return 0;
  return calculateMentsuFu({
    isKantsu: mentsu.type === MentsuType.Kantsu,
    isOpen: isOpenMentsuForFu(mentsu, context),
    isYaochu: isYaochu(mentsu.hais[0]),
  });
}

/** その要素が手牌上で副露（右側）として表示されるか */
function isExposedItem(item: MentsuJantouFuItem): boolean {
  return (
    (item.isOpen || item.type === MentsuType.Kantsu) && !!item.originalMentsu
  );
}
