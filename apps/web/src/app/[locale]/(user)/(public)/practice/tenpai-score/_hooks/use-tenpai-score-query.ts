"use client";

import { useEffect, useRef } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import type { PinnedProblem } from "../../agari-score/_components/agari-score-board";
import { canResumePractice } from "../../_hooks/use-practice-quota";
import { parseGeneratorOptionsFromParams } from "../../agari-score/_lib/parse-practice-params";
import { useTenpaiScoreStore } from "./use-tenpai-score-store";

/** クエリの出題条件のうち、聴牌形の出題に使うものだけを取り出す */
function tenpaiGeneratorOptionsOf(params: URLSearchParams) {
  const { allowedRanges, includeParent, includeChild, includeFuro } =
    parseGeneratorOptionsFromParams(params);
  return { allowedRanges, includeParent, includeChild, includeFuro };
}

/**
 * URL のクエリ（出題条件）を聴牌形の点数計算のストアに適用し、最初の問題を求める
 * 出題条件の適用
 *
 * 出題条件の適用はクエリの変化で判定する（理由は和了形の点数計算の盤面と同じ:
 * 問題の有無で見ると前回の問題が残ったまま条件が無視され、マウント一度きり
 * ではクエリだけ変わる遷移に追随できず、生成失敗時には初期化が止まらない）。
 * ストアの `appliedQuery` が同じなら盤面を離れて戻ってきただけなので、
 * 解答中の問題を引き継いで無料枠を消費し直さない（これも和了形の点数計算と同じ）。
 *
 * 固定の問題（問題ページ）はクエリの代わりに `key` を目印にし、許可を聞かずに
 * その場で組み立てる。引き継ぎに `canResumePractice` を使わないのは、あちらが
 * 「ゲートが許可した問題か」を見るため — 許可を聞かない固定の問題では常に
 * 否になり、戻るたびに解答中の状態が消える。組み立てに失敗していたときは
 * 引き継がない（ルール設定を変えて戻れば組み立てられることがあり、枠も減らない）。
 *
 * @param isClient - hydration が済んだか。済むまでは何もしない
 * @param requestQuestion - 回数制限のゲートを通して問題を生成する
 * @param refreshGate - 引き継いだ問題のまま、無料枠の残りだけ読み直す
 * @param pinnedProblem - URL が指す 1 問。渡すとクエリも無料枠も見ない
 */
export function useTenpaiScoreQuery({
  isClient,
  searchParams,
  requestQuestion,
  refreshGate,
  pinnedProblem,
}: {
  readonly isClient: boolean;
  readonly searchParams: ReadonlyURLSearchParams;
  readonly requestQuestion: () => Promise<void>;
  readonly refreshGate: () => Promise<void>;
  readonly pinnedProblem?: PinnedProblem;
}): void {
  const appliedQueryRef = useRef<string | undefined>(undefined);
  const pinnedKey = pinnedProblem?.key;
  const pinnedBoard = pinnedProblem?.problem;
  useEffect(() => {
    if (!isClient) return;

    if (pinnedKey !== undefined) {
      if (appliedQueryRef.current === pinnedKey) return;
      appliedQueryRef.current = pinnedKey;
      const pinnedStore = useTenpaiScoreStore.getState();
      if (
        pinnedStore.appliedQuery === pinnedKey &&
        pinnedStore.currentQuestion !== undefined
      ) {
        return;
      }
      pinnedStore.applyPracticeQuery(
        pinnedKey,
        tenpaiGeneratorOptionsOf(new URLSearchParams()),
        pinnedBoard,
      );
      pinnedStore.generateNewQuestion();
      return;
    }

    const query = searchParams.toString();
    if (appliedQueryRef.current === query) return;
    appliedQueryRef.current = query;

    const store = useTenpaiScoreStore.getState();
    if (
      store.appliedQuery === query &&
      canResumePractice("tenpai-score", {
        hasQuestion: store.currentQuestion !== undefined,
        generationFailed: store.generationFailed,
      })
    ) {
      if (store.currentQuestion) void refreshGate();
      return;
    }

    // 前回の問題もサーバーの返事を待つ前に消す（理由は和了形の点数計算の盤面と同じ）
    store.applyPracticeQuery(
      query,
      tenpaiGeneratorOptionsOf(new URLSearchParams(query)),
      searchParams.get("problem") ?? undefined,
    );
    void requestQuestion();
  }, [
    isClient,
    searchParams,
    requestQuestion,
    refreshGate,
    pinnedKey,
    pinnedBoard,
  ]);
}
