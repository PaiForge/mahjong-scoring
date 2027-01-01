import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createSearchParamsCache, parseAsInteger } from "nuqs/server";
import type { SearchParams } from "nuqs/server";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { AdminPaginationNav } from "@/app/admin/_components/admin-pagination-nav";
import { requireAdminPage } from "@/app/admin/_lib/auth";
import { adminButtonClasses } from "@/app/admin/_lib/button-classes";
import { adminChipClasses } from "@/app/admin/_lib/chip-classes";
import { formatAdminDateTime } from "@/app/admin/_lib/format-date";
import { ARCHIVE_KINDS } from "@mahjong-scoring/core";
import { problemHref } from "@mahjong-scoring/features/practice/problem-permalink";

import { CuratedProblemNote } from "../_components/curated-problem-note";
import { ProblemPreview } from "../_components/problem-preview";
import { fetchCuratedProblems, type CuratedProblemEntry } from "../_lib/store";

const BASE_PATH = "/admin/curated-problems";

const searchParamsCache = createSearchParamsCache({
  page: parseAsInteger.withDefault(1),
});

/** 一覧の 1 問（見出し・盤面と正解・メモ） */
async function CuratedProblemCard({
  entry,
}: {
  readonly entry: CuratedProblemEntry;
}) {
  const { curated, problem } = entry;
  const t = await getTranslations("admin.curatedProblems");
  const tKinds = await getTranslations("admin.practiceProblemStats.kinds");
  const known = ARCHIVE_KINDS.find((kind) => kind === problem.kind);
  const href = problemHref(problem.publicId);

  return (
    <section className="admin-panel space-y-3 p-5">
      <h4 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm font-bold text-surface-900">
        {/* 例: admin.practiceProblemStats.kinds.agari-score */}
        <span>{known ? tKinds(known) : problem.kind}</span>
        <span className={adminChipClasses("neutral")}>
          {"sanma" in problem.payload
            ? t("tableFormats.sanma")
            : t("tableFormats.yonma")}
        </span>
        <span className="text-xs font-normal text-surface-500">
          {t("createdAt", { date: formatAdminDateTime(curated.createdAt) })}
        </span>
        <Link
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={t("openProblem")}
          className={`font-mono text-xs font-normal ${TEXT_LINK_CLASSES}`}
        >
          {href}
        </Link>
      </h4>
      <ProblemPreview request={problem} />
      <CuratedProblemNote id={curated.id} note={curated.note} />
    </section>
  );
}

/**
 * 作成した問題
 *
 * @description
 * 管理者が盤面を手で入力して保存した問題（`curated_problems`）の一覧。ネットで見かけた
 * 難問のように、練習の生成器からは出にくい盤面を残しておくためのもの。1 問ごとに、盤面・
 * 和了ごとの正解（標準ルール。三麻は既定の三麻のルール）・公開 URL・メモを出す。メモは
 * この画面にだけ出る。
 *
 * 保存した盤面は保存問題（`practice_problems`）の行なので、公開 URL（`/problems/<公開 ID>`）
 * で誰でも開け、問題の報告・本日の問題の候補にも他の保存問題と同じに入る。一覧から外しても
 * 盤面と URL は残る（`_lib/store.ts`）。
 *
 * 保存形式が持たない状況（一発・嶺上開花・海底・ダブルリーチ・赤ドラ・本場・供託）は
 * 作れない。持たせるには保存形式の版を上げる必要がある（core の `problem/archive/types.ts`）。
 *
 * @flow
 * 「問題を作成」→ 入力とプレビュー（`new/`）→ 保存 → この一覧の先頭に出る。メモは一覧の
 * 中で直す。新しい順に 10 問ずつ。
 */
export default async function AdminCuratedProblemsPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  await requireAdminPage();

  const { page } = await searchParamsCache.parse(searchParams);
  const t = await getTranslations("admin.curatedProblems");
  const problems = await fetchCuratedProblems(page);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-3xl text-sm text-surface-600">{t("description")}</p>
        <Link href={`${BASE_PATH}/new`} className={adminButtonClasses()}>
          {t("new")}
        </Link>
      </div>

      {problems.total === 0 ? (
        <p className="text-sm text-surface-500">{t("empty")}</p>
      ) : (
        <>
          <div className="space-y-1 text-sm text-surface-500">
            <p>{t("count", { count: problems.total })}</p>
            <p>{t("answersNote")}</p>
          </div>
          <div className="space-y-6">
            {problems.entries.map((entry) => (
              <CuratedProblemCard key={entry.curated.id} entry={entry} />
            ))}
          </div>
          <AdminPaginationNav
            currentPage={problems.page}
            totalPages={problems.totalPages}
            buildHref={(target) => `${BASE_PATH}?page=${String(target)}`}
          />
        </>
      )}
    </div>
  );
}
