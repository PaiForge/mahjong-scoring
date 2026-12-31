/**
 * リーダーボード詳細
 *
 * @description
 * リーダーボード詳細ページ。
 * 特定の土俵（練習モジュール × 出題設定のバリアント）・期間のランキングを
 * ページネーション付きで表示する。バリアントは `?variant=` で受ける
 * （バリアントを持たない練習では付かない）。
 * 全期間ランキングは `challenge_best_scores` テーブル、
 * 月間ランキングは `challenge_results` テーブルから集計する。
 *
 * @flow
 * 1. 一覧ページのカードをクリックして遷移
 * 2. 指定モジュール・期間のランキングをテーブル表示
 * 3. 期間タブで全期間/月間を切り替え可能
 * 4. 20件ごとにページネーション
 * 5. ログイン中のユーザーがページ外にいる場合、画面下部に自分の順位を表示
 */
import { YonmaOnlyNotice } from "@/app/[locale]/(user)/_components/yonma-only-notice";
import type { Metadata } from "next";
import { Suspense } from "react";

import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { prepareRouteLocale } from "@/i18n/route-locale";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { LinkButton } from "@/app/[locale]/(user)/_components/link-button";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import { createMetadata } from "@/app/_lib/metadata";
import { getOptionalUser } from "@/lib/auth";
import { getBlockedUserIds, withoutBlocked } from "@/lib/blocks/blocks";
import { isHiddenFromLeaderboard } from "@/lib/db/leaderboard-visibility";
import { parsePageParam } from "@/lib/pagination";
import {
  EMPTY_LEADERBOARD,
  getLeaderboard,
} from "@/lib/leaderboard/get-leaderboard";
import { LeaderboardDetailContent } from "../../_components/leaderboard-detail-content";
import { LeaderboardTableSkeleton } from "../../_components/leaderboard-table-skeleton";
import { PeriodSelector } from "../../_components/period-selector";
import { boardTitle } from "../../_lib/board-title";
import { PlayIcon } from "@/app/[locale]/(user)/_components/icons/play-icon";
import { DEFAULT_TABLE_FORMAT } from "@mahjong-scoring/core";
import {
  isLeaderboardPeriod,
  resolveLeaderboardBoard,
  type LeaderboardPeriod,
} from "@mahjong-scoring/features/leaderboard/boards";
import {
  menuTypeToSlug,
  type PracticeBoard,
} from "@mahjong-scoring/features/practice-menu-types";
import {
  LEADERBOARD_PATH,
  practicePlayHref,
} from "@mahjong-scoring/features/routes";

export const dynamic = "force-dynamic";

interface LeaderboardDetailPageProps {
  params: Promise<{
    locale: string;
    period: string;
    module: string;
  }>;
  searchParams: Promise<{
    page?: string;
    variant?: string;
  }>;
}

interface ValidatedParams {
  readonly period: LeaderboardPeriod;
  readonly board: PracticeBoard;
}

function validateParams(
  periodStr: string,
  moduleSlug: string,
  rawVariant: string | undefined,
): ValidatedParams | undefined {
  if (!isLeaderboardPeriod(periodStr)) return undefined;

  // 練習種別として実在するだけでは足りない。ランキングを持たない練習
  // （昇級試験）のスラッグはここで落とす。バリアントは既定に正規化される
  const board = resolveLeaderboardBoard(moduleSlug, rawVariant);
  if (!board) return undefined;

  return { period: periodStr, board };
}

export async function generateMetadata({
  params,
  searchParams,
}: LeaderboardDetailPageProps): Promise<Metadata> {
  const [{ period, module: moduleSlug }, { variant }] = await Promise.all([
    params,
    searchParams,
  ]);
  await prepareRouteLocale(params, `/leaderboard/${period}/${moduleSlug}`);
  const validated = validateParams(period, moduleSlug, variant);
  if (!validated) return {};

  const t = await getTranslations("leaderboard");
  const title = await boardTitle(validated.board);
  const periodLabel = t(`period.${validated.period}`);

  return createMetadata({
    title: `${title} (${periodLabel}) - ${t("title")}`,
  });
}

async function DetailContent({
  period,
  board,
  page,
}: {
  readonly period: LeaderboardPeriod;
  readonly board: PracticeBoard;
  readonly page: number;
}) {
  const user = await getOptionalUser();
  const currentUserId = user?.id ?? undefined;
  const viewerHidden =
    currentUserId === undefined
      ? false
      : await isHiddenFromLeaderboard(currentUserId);

  // 非表示中は母集団から外れているので順位行もハイライトも出ない。順位取得は
  // ランキング全体に ROW_NUMBER を回すため、undefined が返ると分かっている
  // 呼び出しは投げない。
  const [fetched, blockedIds] = await Promise.all([
    getLeaderboard(
      // ページは四麻の土俵だけを並べる
      { ...board, tableFormat: DEFAULT_TABLE_FORMAT },
      period,
      page,
      viewerHidden ? undefined : currentUserId,
    ),
    getBlockedUserIds(currentUserId),
  ]);
  // 取得の失敗は空の表で描く（ページの本体は土俵の名前と挑戦の導線）
  const data = fetched ?? EMPTY_LEADERBOARD;

  return (
    <LeaderboardDetailContent
      currentUserId={currentUserId}
      // ブロックした人の行は除くが、順位・件数・ページ送りは共有の集計のまま
      data={{ ...data, rows: withoutBlocked(data.rows, blockedIds) }}
      viewerHidden={viewerHidden}
    />
  );
}

export default async function LeaderboardDetailPage({
  params,
  searchParams,
}: LeaderboardDetailPageProps) {
  const { period, module: moduleSlug } = await params;
  await prepareRouteLocale(params, `/leaderboard/${period}/${moduleSlug}`);
  const { page: pageParam, variant } = await searchParams;

  const validated = validateParams(period, moduleSlug, variant);
  if (!validated) notFound();

  const page = parsePageParam(pageParam);
  const t = await getTranslations("leaderboard");

  const moduleTitle = await boardTitle(validated.board);
  // その土俵のバリアントで play を開く
  const challengePath = practicePlayHref(
    menuTypeToSlug(validated.board.menuType),
    validated.board.variant,
  );

  return (
    <ContentContainer
      className="space-y-6"
      breadcrumb={[
        { label: t("title"), href: LEADERBOARD_PATH },
        { label: moduleTitle },
      ]}
    >
      <PageTitle>{t("title")}</PageTitle>

      <YonmaOnlyNotice subject="records" />

      <SectionTitle>{moduleTitle}</SectionTitle>

      {/* 期間の表示と切り替えは URL だけで決まる。ランキングの取得を待つ
          必要が無いため Suspense の外に置く（中に入れると、読み込み中は
          消えていて表と一緒に現れ、そのぶん下の内容が動く）。 */}
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-surface-500">
          {t(`period.${validated.period}`)}
        </p>
        <PeriodSelector
          currentPeriod={validated.period}
          board={validated.board}
        />
      </div>

      <Suspense
        key={`${validated.period}:${page}`}
        fallback={<LeaderboardTableSkeleton />}
      >
        <DetailContent
          period={validated.period}
          board={validated.board}
          page={page}
        />
      </Suspense>

      <div className="border-t border-panel pt-4">
        <LinkButton href={challengePath} fullWidth>
          <PlayIcon className="size-4" />
          {t("tryChallenge")}
        </LinkButton>
      </div>
    </ContentContainer>
  );
}
