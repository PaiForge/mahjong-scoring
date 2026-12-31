// 型だけを読む。パスの組み立て（`routes.ts`）が web の proxy にも載るため、
// `@mahjong-scoring/core` の値を引くと牌理のライブラリまで proxy に入る
import type { SanmaRuleId } from "@mahjong-scoring/core";

/**
 * 対局の形式（四麻 / 三麻のルール）の URL パラメータ規約
 * 対局の形式パラメータ
 *
 * 和了形の点数計算と、三麻に対応した練習（レジストリの `supportsSanma`）の
 * play / training / result の URL が持つ。出題の内容を決める値なので、点数帯や
 * 親子と同じく URL に載せる（答え方のような「解答中に切り替える設定」ではない。
 * 切り替えると問題を作り直すのが正しい）。端末の設定から補わない — 同じ URL は
 * どの端末でも同じ形式で開く。
 *
 * 形式とルールを 1 つの値にまとめる（`table=sanma-tenhou`）。2 つのパラメータに
 * 分けると、「三麻でルールの指定なし」「四麻でルールの指定あり」という、意味の
 * 無い組み合わせを URL で書けてしまう。パラメータが無ければ四麻で、既存の URL は
 * そのまま四麻として開く。
 */

/** 対局の形式を指定するクエリパラメータ名 */
export const TABLE_PARAM = "table";

/** 三麻のルールの名前 → URL トークン */
const SANMA_TABLE_TOKENS: Readonly<Record<SanmaRuleId, string>> = {
  tenhou: "sanma-tenhou",
  mahjongSoul: "sanma-mahjong-soul",
};

/** URL トークン → 三麻のルールの名前（ルールの足し忘れはテストが見つける） */
const SANMA_RULE_BY_TOKEN: ReadonlyMap<string, SanmaRuleId> = new Map<
  string,
  SanmaRuleId
>([
  [SANMA_TABLE_TOKENS.tenhou, "tenhou"],
  [SANMA_TABLE_TOKENS.mahjongSoul, "mahjongSoul"],
]);

/**
 * 三麻のルールの URL トークン
 * 対局の形式トークン
 *
 * @returns 三麻なら URL に載せる値。四麻（undefined）は載せないので undefined
 */
export function tableTokenOf(
  sanmaRule: SanmaRuleId | undefined,
): string | undefined {
  return sanmaRule === undefined ? undefined : SANMA_TABLE_TOKENS[sanmaRule];
}

/**
 * `table` の値を三麻のルールとして解釈する
 * 対局の形式解釈
 *
 * 未指定・未知の値は四麻（undefined）として扱う（手打ち URL や古いリンクで
 * 出題が三麻に変わらないようにする）。
 */
export function parseTableParam(value: string | null): SanmaRuleId | undefined {
  return value === null ? undefined : SANMA_RULE_BY_TOKEN.get(value);
}
