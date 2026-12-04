"use client";

import { useTranslations } from "next-intl";

import { ErrorFallback } from "@/app/[locale]/(user)/_components/error-fallback";

/**
 * ランキング用エラー境界
 *
 * 集計クエリ / データフェッチの失敗をページ単位で隔離する。ランキングは日本語でだけ
 * 公開しているので、再試行・ホームへの戻りは `ErrorFallback` の既定値（日本語）のまま。
 */
export default function LeaderboardError({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}) {
  const t = useTranslations("leaderboard");

  return (
    <ErrorFallback
      error={error}
      retry={retry}
      logTag="Leaderboard"
      title={t("error.title")}
      description={t("error.description")}
    />
  );
}
