/**
 * リーダーボード一覧
 *
 * @description
 * リーダーボード一覧ページ。
 * 全土俵（練習 × 出題設定）のランキングを分野ごとの行リンクで並べる。
 * クエリパラメータ `period` で全期間 / 月間を切り替え可能。
 * ログイン中のユーザーには各土俵での自分の順位を表示する。
 *
 * @flow
 * 1. ユーザーがランキングページにアクセス
 * 2. 分野（符の計算 / 翻数 / 点数計算）ごとに土俵の一覧を表示（既定は総合）
 * 3. 各行にユーザーの順位を表示（ログイン時）
 * 4. 行を押すとその土俵の詳細ランキングへ遷移
 */
import { YonmaOnlyNotice } from "@/app/[locale]/(user)/_components/yonma-only-notice";
import type { Metadata } from "next";
import { Suspense } from "react";

import { getTranslations } from "next-intl/server";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { createTitleOnlyMetadata } from "@/app/_lib/metadata";

import { LeaderboardRowListSkeleton } from "../_components/leaderboard-row-list-skeleton";
import { LeaderboardTopContent } from "../_components/leaderboard-top-content";
import {
  isLeaderboardPeriod,
  type LeaderboardPeriod,
} from "@mahjong-scoring/features/leaderboard/boards";
import { LEADERBOARD_PATH } from "@mahjong-scoring/features/routes";
import { prepareRouteLocale } from "@/i18n/route-locale";

export const dynamic = "force-dynamic";

interface LeaderboardIndexPageProps {
  searchParams: Promise<{
    period?: string;
  }>;
}

function parsePeriod(value: string | undefined): LeaderboardPeriod {
  if (value && isLeaderboardPeriod(value)) {
    return value;
  }
  return "all-time";
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/leaderboard">): Promise<Metadata> {
  await prepareRouteLocale(params, "/leaderboard");
  return createTitleOnlyMetadata("leaderboard", "title", LEADERBOARD_PATH);
}

export default async function LeaderboardIndexPage({
  params,
  searchParams,
}: LeaderboardIndexPageProps &
  Pick<PageProps<"/[locale]/leaderboard">, "params">) {
  await prepareRouteLocale(params, "/leaderboard");
  const { period: periodParam } = await searchParams;
  const period = parsePeriod(periodParam);
  const t = await getTranslations("leaderboard");

  return (
    <ContentContainer breadcrumb={[{ label: t("title") }]}>
      <PageTitle>{t("title")}</PageTitle>

      <div className="space-y-6">
        <YonmaOnlyNotice subject="records" />
        <Suspense key={period} fallback={<LeaderboardRowListSkeleton />}>
          <LeaderboardTopContent period={period} />
        </Suspense>
      </div>
    </ContentContainer>
  );
}
