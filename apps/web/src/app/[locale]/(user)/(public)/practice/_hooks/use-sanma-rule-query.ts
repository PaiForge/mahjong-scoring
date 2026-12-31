"use client";

import { useSearchParams } from "next/navigation";
import type { SanmaRuleId } from "@mahjong-scoring/core";
import {
  practiceSanmaRuleOf,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";
import {
  TABLE_PARAM,
  parseTableParam,
} from "@mahjong-scoring/features/practice/score/table-param";

/**
 * URL クエリから三麻のルールを読むフック（四麻は undefined）
 * URL 対局形式
 *
 * `?table=` を解釈する。未指定・不正値と、三麻に対応していない練習は四麻。
 * 端末の設定からは補わない（同じ URL はどの端末でも同じ形式で開く）。
 * クライアントで読む理由と、呼び出し側が `Suspense` で包む約束は
 * {@link import("./use-variant-query").useVariantQuery} と同じ。
 */
export function useSanmaRuleQuery(
  slug: PracticeMenuSlug,
): SanmaRuleId | undefined {
  return practiceSanmaRuleOf(
    slug,
    parseTableParam(useSearchParams().get(TABLE_PARAM)),
  );
}
