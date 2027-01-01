import { useTranslations } from "next-intl";

import { computeProblemFacets } from "@mahjong-scoring/features/problem-facets/compute";
import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";

import { FacetTable } from "../../problem-categories/_components/facet-table";
import { ProblemBoard } from "../../problem-reports/_components/problem-board";

/**
 * 盤面 1 つの表示（盤面 + 和了ごとの正解）
 * 問題の表示
 *
 * 上に盤面（問題の報告の詳細と同じ部品）、下に和了ごとの正解と属性の表を出す。正解は
 * その場で計算する（features の `computeProblemFacets`。標準ルール、三麻は既定の三麻の
 * ルール）。DB の属性の表（`practice_problem_facets`）を読まないのは、保存前のプレビュー
 * にも使うためと、属性の表が三麻の盤面を持たないため。
 *
 * 一覧（サーバー）と作成フォームのプレビュー（クライアント）の両方から使う。
 *
 * @param request - 盤面。DB から読んだ行（`kind` は文字列、`payload` は未検証）でもよい。
 *   いまの採点で組み立てられない盤面は、その旨だけを出す
 */
export function ProblemPreview({
  request,
}: {
  readonly request: {
    readonly kind: string;
    readonly schemaVersion: number;
    readonly payload: PracticeProblemArchiveRequest["payload"];
  };
}) {
  const t = useTranslations("admin.curatedProblems");
  const facets = computeProblemFacets(request);
  return (
    <div className="space-y-3">
      <ProblemBoard payload={request.payload} />
      {facets.set.status === "ok" ? (
        <FacetTable rows={facets.rows} />
      ) : (
        <p className="text-sm text-red-700">{t("unreadable")}</p>
      )}
    </div>
  );
}
