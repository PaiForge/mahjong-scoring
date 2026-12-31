/**
 * マイレコード
 *
 * @description ログインユーザーのチャレンジモード成績をダッシュボード形式で閲覧する。
 *   KPIカード（ベストスコア・平均スコア）、スコア推移チャート、直近チャレンジ履歴を表示。
 *   期間と練習種別でフィルタリング可能。
 *   `?menu=<練習種別>&variant=<バリアント>` で開くと、その土俵を選択した状態で
 *   表示する（練習結果ページの「記録」セクションからの導線で使う）。
 * @flow ダッシュボード閲覧 → 期間/種別変更 → 全履歴ページへ遷移
 */
import { YonmaOnlyNotice } from "@/app/[locale]/(user)/_components/yonma-only-notice";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { createPrivateMetadata } from "@/app/_lib/metadata";
import { requireConfirmedUser } from "@/lib/auth";

import { ChallengeDashboard } from "../_components/challenge-dashboard";
import {
  getPeriodRange,
  getPreviousPeriodRange,
} from "@mahjong-scoring/features/my-record/period";
import {
  isDatePeriod,
  type DatePeriod,
} from "@mahjong-scoring/features/my-record/types";
import { fetchAvailableBoards, fetchChallengeAttempts } from "../_lib/queries";
import {
  resolveRequestedBoard,
  selectRecordBoard,
} from "@mahjong-scoring/features/my-record/requested-board";
import { MypageSubpageLayout } from "../../_components/mypage-subpage-layout";
import { prepareRouteLocale } from "@/i18n/route-locale";
import { MY_RECORD_PATH } from "@mahjong-scoring/features/routes";

import { confirmedGuardOptions } from "../../../_lib/guard-options";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mypage/challenges">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/mypage/challenges");
  return createPrivateMetadata("mypage.challenges", "pageTitle", { locale });
}

interface ChallengesPageProps {
  readonly searchParams: Promise<
    Record<string, string | readonly string[] | undefined>
  >;
}

export default async function ChallengesPage({
  params,
  searchParams,
}: ChallengesPageProps &
  Pick<PageProps<"/[locale]/mypage/challenges">, "params">) {
  const locale = await prepareRouteLocale(params, "/mypage/challenges");
  const t = await getTranslations("mypage.challenges");

  const { user } = await requireConfirmedUser(
    confirmedGuardOptions(MY_RECORD_PATH, locale),
  );

  // サーバーサイドで初期データをプリフェッチし、クライアントの初回 useEffect を省略する
  const availableBoards = await fetchAvailableBoards(user.id);
  const query = await searchParams;
  // `?period=` の指定（マイページのアクティビティの内訳の行）。無い・不正なら今週
  const initialPeriod: DatePeriod = isDatePeriod(query.period)
    ? query.period
    : "thisWeek";

  // `?menu=&variant=` の指定を初期選択にする。記録の無い土俵・未知の値は
  // 既定に落とす（空のダッシュボードを開かせない）
  // ダッシュボードの初期選択。プリフェッチする土俵とクライアントの初期選択が
  // 食い違うと、初回描画だけ別の土俵のデータが出るため同じ値を両方に渡す
  const initialBoard = selectRecordBoard(
    availableBoards,
    resolveRequestedBoard(query),
  );

  let initialAttempts: {
    current: Awaited<ReturnType<typeof fetchChallengeAttempts>>["current"];
    previous: Awaited<ReturnType<typeof fetchChallengeAttempts>>["previous"];
  } = { current: [], previous: [] };

  if (initialBoard) {
    const now = new Date();
    const currentRange = getPeriodRange(initialPeriod, now);
    const previousRange = getPreviousPeriodRange(initialPeriod, now);
    initialAttempts = await fetchChallengeAttempts(
      user.id,
      initialBoard,
      currentRange.start,
      currentRange.end,
      previousRange.start,
      previousRange.end,
    );
  }

  return (
    <MypageSubpageLayout title={t("pageTitle")}>
      <div className="space-y-6">
        <YonmaOnlyNotice subject="records" />
        <ChallengeDashboard
          initialBoards={availableBoards}
          initialBoard={initialBoard}
          initialPeriod={initialPeriod}
          initialAttempts={initialAttempts}
        />
      </div>
    </MypageSubpageLayout>
  );
}
