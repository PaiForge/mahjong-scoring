import { YAKUMAN_HAN } from "@mahjong-scoring/core";

/**
 * 役翻数練習の選択肢（1〜6翻 + 役満）
 * 役翻数選択肢
 *
 * 出題盤面の回答フォームと問題別一覧で同じ選択肢・同じ表記を使うため、
 * web とモバイルの両方からここを引く（翻数即答の `HAN_COUNT_OPTIONS` と
 * 同じ位置づけ）。
 *
 * 翻数即答の `HAN_COUNT_OPTIONS`（1〜4翻と満貫以上の区分）と値域が違うのは意図した
 * もので、役 1 つの翻数を答える役翻数練習では、出題される役が取り得る翻数
 * （1〜6翻と役満）を翻数のまま並べる。清一色の 6翻のように役ごとの翻数そのものを
 * 覚える練習なので、区分にまとめない。合計翻数を答える翻数即答とは問う対象が
 * 違うため、選択肢を共有しない。
 */
export const YAKU_HAN_OPTIONS = [1, 2, 3, 4, 5, 6, YAKUMAN_HAN] as const;

/**
 * 出題の手が門前か鳴きかの表記（「門前」か「鳴き」）
 * 役翻数状態表記
 *
 * 出題のバッジと問題別一覧で同じ表記にするため、web とモバイルの両方から
 * ここを引く。
 *
 * @param t - `menzen` / `naki` キーを持つ翻訳関数（yakuHanChallenge）
 */
export function yakuHanStateLabel(
  isMenzen: boolean,
  t: (key: string) => string,
): string {
  return isMenzen ? t("menzen") : t("naki");
}
