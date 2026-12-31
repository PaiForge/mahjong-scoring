import { isHaiKindId } from "@mahjong-scoring/core";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { tileNameKey } from "@mahjong-scoring/features/tiles/tile-name-key";
import { getTranslations } from "next-intl/server";

/** 牌を文字にする関数の組 */
export interface TileNames {
  /** 牌 1 枚の名前（一萬・1 man） */
  readonly nameOf: (hai: number) => string;
  /** 牌の並び（「二萬 三萬」・「2 man, 3 man」） */
  readonly listOf: (hais: readonly number[]) => string;
  /** 組み立て済みの文字列（副露など）の並び。区切りは牌の並びと同じ */
  readonly join: (parts: readonly string[]) => string;
}

/**
 * 牌の名前と並びを、その言語の文字にする関数を作る
 * 牌名整形
 *
 * 問題ページの title / description と「この問題の条件」が同じ書き方をするために
 * 1 箇所に置く。区切りは辞書ではなく `Intl.ListFormat` の `unit` に任せる
 * （日本語は空白、英語はコンマ区切り）。
 *
 * @param locale - ページの言語（`prepareRouteLocale` で確定させたもの）
 */
export async function getTileNames(
  locale: SupportedLocale,
): Promise<TileNames> {
  const t = await getTranslations("common");
  const list = new Intl.ListFormat(locale, { type: "unit", style: "short" });
  const join = (parts: readonly string[]) => list.format(parts);
  const nameOf = (hai: number) => {
    // 盤面は保存形式の検証を通っているので、ここに来るのは実装の誤りだけ
    if (!isHaiKindId(hai)) throw new Error(`unknown tile id: ${hai}`);
    // 完成形のキーの例: common.tileNames.m1 / common.tileNames.ton
    return t(`tileNames.${tileNameKey(hai)}`);
  };
  return { nameOf, join, listOf: (hais) => join(hais.map(nameOf)) };
}
