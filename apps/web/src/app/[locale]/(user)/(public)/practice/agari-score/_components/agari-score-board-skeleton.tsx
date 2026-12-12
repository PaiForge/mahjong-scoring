"use client";

import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { useScoreInput } from "@/app/_hooks/use-display-settings-store";
import { ScoreBoardSkeletonFrame } from "./score-board-skeleton-frame";

/**
 * プレイ画面のローディングスケルトン
 * 練習ボードスケルトン
 *
 * 本体（AgariScoreBoardInner の最終レンダリング）の回答欄の形を、聴牌形
 * 点数計算と共通の外枠（{@link ScoreBoardSkeletonFrame}）に入れる。
 *
 * @param requireHanFu - 翻数・符の欄を出すか。URL を読む前（Suspense の
 *   fallback）は分からないので、設定の既定（出さない）に合わせる
 */
export function AgariScoreBoardSkeleton({
  requireHanFu = false,
}: {
  readonly requireHanFu?: boolean;
}) {
  return (
    <ScoreBoardSkeletonFrame translationNamespace="agariScore">
      <ScoreAnswerFormSkeleton requireHanFu={requireHanFu} />
    </ScoreBoardSkeletonFrame>
  );
}

/** タイルの点数の欄の形（列 × 行）。子の点数の帯（3 列）で代表させる */
const SCORE_TILE_COLUMNS = 3;
const SCORE_TILE_ROWS = 5;

/**
 * 回答フォーム（{@link ScorePracticeAnswerForm}）のスケルトン
 * 回答フォームスケルトン
 *
 * 翻・符の select（各 label 付き）と点数の欄、回答するボタンの形。フォームは
 * 端末ローカルのルール設定で選択肢が変わるため、サーバーの HTML には出せず
 * ハイドレーション後に差し替える。その間この形で高さを確保する
 * （和了形の点数計算の盤面・体験ページ・本日の問題が共有する）。
 *
 * 点数の欄は入力方式の設定に合わせる。既定のタイルでは「満貫未満 / 満貫以上」
 * の切り替えとタイルの格子、select では入力欄 1 つ。select の形だけを出すと、
 * 既定の人には実物（格子）より大幅に低く、差し替えで下が大きく動く。タイルの
 * 列と行は問題（親子・ツモ / ロン）で変わるので、子の帯で代表させる。
 * 設定はハイドレーション後に読めるので、select の人も最初の描画はタイルの形
 * （`useScoreInput` が既定を返す。実物のフォームと同じ）。
 *
 * 回答するボタンは、選んだ時点で送られる形（タイルで点数だけを問う）には無い。
 *
 * @param requireHanFu - 翻数・符の欄を出すか（既定 true。体験ページは常に出す）
 */
export function ScoreAnswerFormSkeleton({
  requireHanFu = true,
}: {
  readonly requireHanFu?: boolean;
}) {
  const tiles = useScoreInput() === "tiles";
  return (
    <div className="space-y-5">
      {requireHanFu &&
        ["han", "fu"].map((field) => (
          <div key={field} className="space-y-2">
            <SkeletonBar className="h-4 w-16" />
            <SkeletonBar radius="lg" className="h-12" />
          </div>
        ))}
      <div className="space-y-2">
        <SkeletonBar className="h-4 w-16" />
        {tiles ? (
          <div className="space-y-3">
            <SkeletonBar radius="lg" className="h-11" />
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from(
                { length: SCORE_TILE_COLUMNS * SCORE_TILE_ROWS },
                (_, i) => (
                  <SkeletonBar key={i} radius="lg" className="h-11" />
                ),
              )}
            </div>
          </div>
        ) : (
          <SkeletonBar radius="lg" className="h-12" />
        )}
      </div>
      {/* 回答するボタン（実体は primary 色のため一段濃いトーンで表現） */}
      {(requireHanFu || !tiles) && (
        <SkeletonBar radius="lg" className="h-12 w-full" tone={300} />
      )}
    </div>
  );
}
