import { useLocalSearchParams } from "expo-router";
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
 * URL の `?table=` を三麻のルールとして返す（四麻は undefined）
 * ルート対局形式
 *
 * 未指定・不正値と、三麻に対応していない練習は四麻。端末の設定からは
 * 補わない（web の `useSanmaRuleQuery` と同じ）。
 */
export function useRouteSanmaRule(
  slug: PracticeMenuSlug,
): SanmaRuleId | undefined {
  const params = useLocalSearchParams<{ [TABLE_PARAM]?: string }>();
  const raw = params[TABLE_PARAM];
  return practiceSanmaRuleOf(
    slug,
    parseTableParam(typeof raw === "string" ? raw : null),
  );
}
