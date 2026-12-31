"use client";

import { useOnFinished } from "@mahjong-scoring/features/session/use-on-finished";
import { useLocalizedRouter } from "./use-localized-router";
import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";
import { RUN_PARAM } from "@mahjong-scoring/features/challenge/challenge-run";
import { FINISH_REASON_PARAM } from "@mahjong-scoring/features/challenge/finish-reason";
import {
  TABLE_PARAM,
  tableTokenOf,
} from "@mahjong-scoring/features/practice/score/table-param";
import { VARIANT_PARAM } from "@mahjong-scoring/features/routes";
import {
  readSanmaRuleFromLocation,
  readVariantFromLocation,
} from "../_lib/variant-param";
import type { FinalResult } from "@mahjong-scoring/features/session/use-timed-session";

/** 練習終了時に呼び出されるコールバックの引数 */
export interface FinishCallbackArgs {
  readonly correctCount: number;
  readonly incorrectCount: number;
  readonly totalCount: number;
  readonly elapsedMs: number;
  /**
   * 走った出題設定のバリアント（URL の `?variant=` を正規化した値）。
   * 記録の土俵（`leaderboard_key`）になる。設定を持たない練習は `DEFAULT_VARIANT`
   */
  readonly variant: string;
}

/**
 * 練習終了コールバックの返り値
 * 終了コールバック結果
 *
 * `grant` が設定されている場合、結果ページの URL に `grant=<id>` クエリパラメータとして
 * 付与される。これは `challenge_results.id` で、結果ページでの EXP 付与情報の
 * サーバーサイド再取得に使用される。
 *
 * `promoted` は今回の保存で新たに付与された段級位 slug。結果ページの URL に
 * `promoted=<slug>`（複数可）として付与され、昇級バナーの表示に使用される。
 * 表示側はクエリ値を鵜呑みにせず `user_ranks` と突き合わせて検証する。
 */
export interface FinishCallbackResult {
  readonly grant?: string;
  readonly promoted?: readonly string[];
}

interface UseFinishRedirectOptions {
  /** 練習終了フラグ */
  readonly isFinished: boolean;
  /**
   * ゲーム終了時の確定結果
   * 終了スナップショット
   *
   * ref ベースで取得されるため、React の state バッチングに依存しない正確な値を持つ。
   */
  readonly finalResult: FinalResult | undefined;
  /** 経過時間（ミリ秒） */
  readonly elapsedMs: number;
  /** 練習のスラッグ。URL のバリアントを正規化するのに使う */
  readonly slug: PracticeMenuSlug;
  /** リダイレクト先パス（例: "/practice/jantou-fu/result"） */
  readonly resultPath: string;
  /**
   * 練習終了時に呼び出されるコールバック（スコア保存等）
   * `FinishCallbackResult` を返すと、結果ページ URL にクエリパラメータが追加される。
   */
  readonly onFinish?: (
    args: FinishCallbackArgs,
  ) =>
    | Promise<FinishCallbackResult | void | undefined>
    | FinishCallbackResult
    | void;
}

/**
 * 練習終了時にリザルトページへリダイレクトする
 * 終了時リダイレクト
 *
 * `finalResult` が確定（undefined でない）かつ `isFinished` が true のとき、
 * `onFinish` コールバックを実行してからリダイレクトする。
 *
 * 出題設定のバリアントは終了の瞬間に URL から読み、`onFinish` の引数と
 * 結果ページの URL（`?variant=`）の両方へ同じ値を渡す。終了理由
 * （`?reason=`）も URL に載せる。結果ページはこれで
 * 「もう一度」のリンク・過去記録の比較・ランキングのプレビューを同じ土俵に
 * 向ける。三麻で走った回は対局の形式（`?table=`）も同じ理由で載せる（四麻には
 * 付けない）。
 *
 * 回 ID（`?run=`、終了時刻）も載せる。結果ページの問題別一覧は
 * sessionStorage に残した保存のうち、この回のものだけを出す
 * （{@link import("../_lib/challenge-run").unpackStoredResults}）。
 */
export function useFinishRedirect({
  isFinished,
  finalResult,
  elapsedMs,
  slug,
  resultPath,
  onFinish,
}: UseFinishRedirectOptions) {
  // 結果ページへは今の言語のまま送る（英語の play から日本語の result へ落とさない）
  const router = useLocalizedRouter();
  // 終了が確定した瞬間に 1 回だけ保存して結果ページへ送る
  useOnFinished(isFinished ? finalResult : undefined, (final) => {
    const { correctCount, incorrectCount, totalCount, reason, finishedAt } =
      final;
    const variant = readVariantFromLocation(slug);
    const tableToken = tableTokenOf(readSanmaRuleFromLocation(slug));

    const buildResultUrl = (result?: FinishCallbackResult): string => {
      const params = new URLSearchParams({
        correct: correctCount.toString(),
        total: totalCount.toString(),
        time: elapsedMs.toString(),
      });
      params.set(VARIANT_PARAM, variant);
      if (tableToken !== undefined) params.set(TABLE_PARAM, tableToken);
      // 結果ページは時間切れなら問題別一覧に最後の 1 問（回答なし）が
      // 足されるので、スケルトンの行数を合わせるために理由も渡す
      params.set(FINISH_REASON_PARAM, reason);
      params.set(RUN_PARAM, finishedAt.toString());
      if (result?.grant) params.set("grant", result.grant);
      for (const rankSlug of result?.promoted ?? []) {
        params.append("promoted", rankSlug);
      }
      return `${resultPath}?${params.toString()}`;
    };

    void (async () => {
      try {
        const result = onFinish
          ? await Promise.resolve(
              onFinish({
                correctCount,
                incorrectCount,
                totalCount,
                elapsedMs,
                variant,
              }),
            )
          : undefined;
        router.push(buildResultUrl(result ?? undefined));
      } catch (error: unknown) {
        console.error("[useFinishRedirect] onFinish failed:", error);
        router.push(buildResultUrl());
      }
    })();
  });
}
