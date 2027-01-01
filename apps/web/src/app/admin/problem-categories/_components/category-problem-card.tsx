import { getTranslations } from "next-intl/server";

import { formatAdminDateTime } from "@/app/admin/_lib/format-date";
import { ARCHIVE_KINDS } from "@mahjong-scoring/core";

import { ProblemBoard } from "../../problem-reports/_components/problem-board";
import type { CategoryProblem } from "../_lib/queries";
import { FacetTable } from "./facet-table";

/**
 * 分類に当てはまる問題 1 問（盤面 + 和了ごとの属性）
 * 問題分類カード
 *
 * 上に保存した盤面（問題の報告の詳細と同じ部品）、下に和了ごとの属性の表
 * （{@link FacetTable}）を出す。
 */
export async function CategoryProblemCard({
  problem,
}: {
  readonly problem: CategoryProblem;
}) {
  const t = await getTranslations("admin.problemCategories");
  const tKinds = await getTranslations("admin.practiceProblemStats.kinds");
  const known = ARCHIVE_KINDS.find((kind) => kind === problem.kind);

  return (
    <section className="admin-panel space-y-3 p-5">
      <h4 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm font-bold text-surface-900">
        {/* 例: admin.practiceProblemStats.kinds.agari-score */}
        <span>{known ? tKinds(known) : problem.kind}</span>
        <span className="font-mono text-xs font-normal text-surface-500">
          {problem.id}
        </span>
        <span className="text-xs font-normal text-surface-500">
          {t("problem.savedAt", {
            date: formatAdminDateTime(problem.createdAt),
          })}
        </span>
      </h4>
      <ProblemBoard payload={problem.payload} />
      <FacetTable rows={problem.rows} />
    </section>
  );
}
