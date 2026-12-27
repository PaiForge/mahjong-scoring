import type { MachiType } from "@pai-forge/riichi-mahjong";

/**
 * 待ちの形ごとの待ち符
 * 待ち符表
 *
 * 嵌張・辺張・単騎は受け入れが狭い待ちとして 2 符、両面・双碰は 0 符。
 * ノベタンは単騎として扱う（形の分類はライブラリの `classifyMachi`）。
 */
const MACHI_FU: Readonly<Record<MachiType, number>> = {
  Ryanmen: 0,
  Shanpon: 0,
  Kanchan: 2,
  Penchan: 2,
  Tanki: 2,
};

/** 待ちの形の一覧。待ち符表を正本とし、分類でも同じ値を使う。 */
export const MACHI_TYPES: readonly MachiType[] = Object.keys(MACHI_FU).filter(
  (value): value is MachiType => Object.hasOwn(MACHI_FU, value),
);

/**
 * 待ちの形から待ち符を返す
 * 待ち符計算
 *
 * @param machiType 待ちの形
 */
export function calculateMachiFu(machiType: MachiType): number {
  return MACHI_FU[machiType];
}

/**
 * 符が付く待ちか（嵌張・辺張・単騎）
 * 待ち符の有無
 *
 * 符の内訳に行が出る待ちの判定。復習の題材・候補の条件・問題の分類が同じ判定を使う。
 *
 * @param machiType 待ちの形
 */
export function hasMachiFu(machiType: MachiType): boolean {
  return calculateMachiFu(machiType) > 0;
}
