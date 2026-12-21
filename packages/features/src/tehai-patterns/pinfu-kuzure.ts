import {
  FUTEI_FU,
  HaiKind,
  MENZEN_RON_AGARI_FU,
  TSUMO_AGARI_FU,
  mentsuTehaiFu,
} from "@mahjong-scoring/core";

import { buildDemoTehai } from "../board/demo-tehai";

/**
 * 「平和にならない順子手」の解説ページの例示と、符の組み合わせの網羅
 * 平和にならない順子手の解説データ
 *
 * 門前で 4 面子がすべて順子の手は、雀頭と待ちのどちらにも符が付かなければ
 * 平和になる。平和にならないのは雀頭か待ちに符が付くときだけで、そのときの
 * 符はツモなら 30 符、ロンなら 40 符に必ず収まる。ページはこれを例と表で示す。
 */

/** 例示の場（東場・南家）。白は役牌、数牌と西・北は役牌でない */
const EXAMPLE_KAZE = { bakaze: HaiKind.Ton, jikaze: HaiKind.Nan } as const;

/**
 * 雀頭が役牌で平和にならない例
 *
 * 234m 567p 345s と 67s の両面待ちに、雀頭が白。8s をツモ。待ちは両面でも
 * 雀頭に 2 符が付くので平和にならず、副底 20 + ツモ 2 + 雀頭 2 = 24 符を
 * 切り上げて 30 符。役は門前清自摸和だけ（ロンでは役が無いのでツモで見せる）。
 */
export const PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE = {
  ...EXAMPLE_KAZE,
  tehai: buildDemoTehai([
    HaiKind.ManZu2,
    HaiKind.ManZu3,
    HaiKind.ManZu4,
    HaiKind.PinZu5,
    HaiKind.PinZu6,
    HaiKind.PinZu7,
    HaiKind.SouZu3,
    HaiKind.SouZu4,
    HaiKind.SouZu5,
    HaiKind.SouZu6,
    HaiKind.SouZu7,
    HaiKind.SouZu8,
    HaiKind.Haku,
    HaiKind.Haku,
  ]),
  agariHai: HaiKind.SouZu8,
  isTsumo: true,
} as const;

/**
 * 待ちが両面でなくて平和にならない例
 *
 * 234m 456m 567p 22s と 68s の嵌張待ち。7s をロン。雀頭は数牌でも待ちに
 * 2 符が付くので平和にならず、副底 20 + 門前ロン 10 + 待ち 2 = 32 符を
 * 切り上げて 40 符。役は断么九だけ。
 */
export const PINFU_KUZURE_KANCHAN_EXAMPLE = {
  ...EXAMPLE_KAZE,
  tehai: buildDemoTehai([
    HaiKind.ManZu2,
    HaiKind.ManZu3,
    HaiKind.ManZu4,
    HaiKind.ManZu4,
    HaiKind.ManZu5,
    HaiKind.ManZu6,
    HaiKind.PinZu5,
    HaiKind.PinZu6,
    HaiKind.PinZu7,
    HaiKind.SouZu2,
    HaiKind.SouZu2,
    HaiKind.SouZu6,
    HaiKind.SouZu7,
    HaiKind.SouZu8,
  ]),
  agariHai: HaiKind.SouZu7,
  isTsumo: false,
} as const;

/**
 * 雀頭の種類（符の付き方で分けたもの）
 *
 * - `none` — 数牌・役牌でない風牌（0 符）
 * - `yakuhai` — 役牌（2 符）
 * - `renpuu` — 連風牌を 4 符で数えるルールの連風牌（4 符）。2 符で数える
 *   ルールでは `yakuhai` と同じ行になる
 */
export type PinfuKuzureJantou = "none" | "yakuhai" | "renpuu";

/**
 * 待ちの種類（符の付き方で分けたもの）
 *
 * - `ryanmen` — 両面（0 符）
 * - `other` — 嵌張・辺張・単騎（2 符）
 */
export type PinfuKuzureMachi = "ryanmen" | "other";

/** 雀頭と待ちの組み合わせ 1 つと、そのときの符 */
export interface PinfuKuzureFuRow {
  readonly jantou: PinfuKuzureJantou;
  readonly machi: PinfuKuzureMachi;
  /** 雀頭の符 + 待ちの符 */
  readonly addedFu: number;
  /** ツモの切り上げ前の合計（副底 + ツモ + 雀頭 + 待ち） */
  readonly tsumoTotal: number;
  /** ロンの切り上げ前の合計（副底 + 門前ロン + 雀頭 + 待ち） */
  readonly ronTotal: number;
  /** ツモの符（10 符単位に切り上げた後） */
  readonly tsumoFu: number;
  /** ロンの符（10 符単位に切り上げた後） */
  readonly ronFu: number;
}

const JANTOU_FU: Readonly<Record<PinfuKuzureJantou, number>> = {
  none: 0,
  yakuhai: 2,
  renpuu: 4,
};

const MACHI_FU: Readonly<Record<PinfuKuzureMachi, number>> = {
  ryanmen: 0,
  other: 2,
};

/**
 * 平和にならない門前の順子手の、雀頭と待ちの組み合わせをすべて並べる
 * 平和にならない順子手の符の網羅
 *
 * 面子はすべて順子で 0 符なので、符が動くのは雀頭（0 / 2 / 4 符）と待ち
 * （0 / 2 符）だけ。6 通りのうち、どちらも 0 符の 1 通りは平和そのものなので
 * 除き、残る 5 通りを符の少ない順に返す。どの行もツモは 30 符、ロンは 40 符に
 * なる（テストが固定する）。
 */
export function pinfuKuzureFuRows(): readonly PinfuKuzureFuRow[] {
  const jantous: readonly PinfuKuzureJantou[] = ["none", "yakuhai", "renpuu"];
  const machis: readonly PinfuKuzureMachi[] = ["ryanmen", "other"];
  return jantous.flatMap((jantou) =>
    machis.flatMap((machi): PinfuKuzureFuRow[] => {
      const addedFu = JANTOU_FU[jantou] + MACHI_FU[machi];
      // 雀頭にも待ちにも符が付かない組は平和
      if (addedFu === 0) return [];
      const tsumoTotal = FUTEI_FU + TSUMO_AGARI_FU + addedFu;
      const ronTotal = FUTEI_FU + MENZEN_RON_AGARI_FU + addedFu;
      return [
        {
          jantou,
          machi,
          addedFu,
          tsumoTotal,
          ronTotal,
          tsumoFu: mentsuTehaiFu(addedFu, { winType: "tsumo", isMenzen: true }),
          ronFu: mentsuTehaiFu(addedFu, { winType: "ron", isMenzen: true }),
        },
      ];
    }),
  );
}
