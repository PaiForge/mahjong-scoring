import type { SanmaRuleId } from "@mahjong-scoring/core";
import {
  practiceSanmaRuleOf,
  resolvePracticeVariant,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";
import {
  TABLE_PARAM,
  parseTableParam,
} from "@mahjong-scoring/features/practice/score/table-param";
import { VARIANT_PARAM } from "@mahjong-scoring/features/routes";

/**
 * 今のページの URL からバリアントを読む（クライアント専用）
 * 現在バリアント読み出し
 *
 * バリアントの URL パラメータの規約は features の `routes.ts` が持つ。
 *
 * チャレンジの終了時（`useFinishRedirect`）と中断時（`ChallengeShell` の
 * 「やめる」）が使う。`useSearchParams()` で読むとシェル全体がクライアント
 * 描画になり、静的ルートのプリレンダーが崩れるため、その瞬間に一度だけ
 * `location` から読む。バリアントはセッション中に変わらないので購読は
 * 要らない。描画時に読むリンクには `WithUrlVariant` を使うこと。
 */
export function readVariantFromLocation(slug: PracticeMenuSlug): string {
  return resolvePracticeVariant(
    slug,
    readQueryFromLocation(VARIANT_PARAM) ?? undefined,
  );
}

/**
 * 今のページの URL から三麻のルールを読む（クライアント専用。四麻は undefined）
 * 現在対局形式読み出し
 *
 * 使う場面と理由は {@link readVariantFromLocation} と同じ。三麻に対応して
 * いない練習では、URL に指定があっても四麻になる（`practiceSanmaRuleOf`）。
 */
export function readSanmaRuleFromLocation(
  slug: PracticeMenuSlug,
): SanmaRuleId | undefined {
  return practiceSanmaRuleOf(
    slug,
    parseTableParam(readQueryFromLocation(TABLE_PARAM)),
  );
}

function readQueryFromLocation(name: string): string | null {
  return typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get(name);
}
