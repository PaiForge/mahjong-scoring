// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { completeCountdown } from "@mahjong-scoring/features/test/timer-helpers";
import { renderHook, act } from "@testing-library/react";
import { useTimedSession } from "./use-timed-session";
import { useFinishRedirect } from "./use-finish-redirect";
import { useGameTimer } from "@mahjong-scoring/features/session/use-game-timer";

/**
 * useFinishRedirect + useTimedSession の統合テスト
 * 終了時リダイレクトフック統合テスト
 *
 * 3ミス到達による強制ゲームオーバー、時間切れ、両方のパスで
 * `onFinish` コールバックが呼ばれ、結果ページへのリダイレクトが
 * `grant` クエリ付きで実行されることを検証する。
 */

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));

import { routerPush } from "@/test/navigation-mock";

interface SessionHookResult {
  session: ReturnType<typeof useTimedSession>;
  onFinish: ReturnType<typeof vi.fn>;
}

function useSession(
  onFinishImpl: (args: unknown) => Promise<{ grant?: string } | undefined>,
): SessionHookResult {
  const session = useTimedSession();
  const onFinish = vi.fn(onFinishImpl);
  useFinishRedirect({
    isFinished: session.gameSession.isFinished,
    finalResult: session.gameSession.finalResult,
    elapsedMs: 0,
    slug: "jantou-fu",
    resultPath: "/practice/jantou-fu/result",
    onFinish,
  });
  return { session, onFinish };
}

describe("useFinishRedirect integration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    routerPush.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("3ミス到達で終了したとき onFinish が呼ばれ grant 付き URL に push される", async () => {
    const onFinishImpl = vi.fn().mockResolvedValue({ grant: "cr-gameover" });
    const { result } = renderHook(() => useSession(onFinishImpl));

    completeCountdown();

    // 3回連続で不正解 → mistakeLimit = 3 到達
    for (let i = 0; i < 3; i++) {
      act(() => {
        result.current.session.gameSession.handleAnswer(false, () => undefined);
      });
      // feedbackDurationMs = 800
      act(() => {
        vi.advanceTimersByTime(800);
      });
    }

    // 保留中の Promise 解決を待つ
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.onFinish).toHaveBeenCalledTimes(1);
    expect(result.current.onFinish).toHaveBeenCalledWith(
      expect.objectContaining({
        correctCount: 0,
        incorrectCount: 3,
        totalCount: 3,
        // 設定を持たない練習は既定の土俵
        variant: "default",
      }),
    );
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringContaining("variant=default"),
    );
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringContaining("grant=cr-gameover"),
    );
    // 結果ページは終了理由で問題別一覧の行数を決める
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringContaining("reason=mistakeLimit"),
    );
    // 結果ページは回 ID で sessionStorage の一覧がこの回のものか確かめる
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringMatching(/[?&]run=\d+/),
    );
  });

  it("時間切れで終了したとき onFinish が呼ばれ grant 付き URL に push される", async () => {
    const onFinishImpl = vi.fn().mockResolvedValue({ grant: "cr-timeout" });
    const { result } = renderHook(() => useSession(onFinishImpl));

    completeCountdown();

    // 時間切れを手動でトリガ
    act(() => {
      result.current.session.timerControl.onTimeLimitReached();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.onFinish).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringContaining("grant=cr-timeout"),
    );
    expect(routerPush).toHaveBeenCalledWith(
      expect.stringContaining("reason=timeUp"),
    );
  });

  /**
   * 実機に近い形で ChallengeShell 相当のセットアップを再現する:
   * - `useTimedSession` でゲーム状態を管理
   * - `useGameTimer` が 100ms ごとに `elapsedMs` を更新（`useFinishRedirect` の依存配列に影響）
   * - `useFinishRedirect` で結果ページへのリダイレクトを監視
   *
   * 3ミスパスで `savePracticeResult` 相当の非同期処理を挟んだうえで
   * `grant` 付き URL に push されることを検証する。
   */
  function useShellLike(
    onFinishImpl: (args: unknown) => Promise<{ grant?: string } | undefined>,
  ) {
    const session = useTimedSession();
    const onFinish = vi.fn(onFinishImpl);
    const { elapsedMs } = useGameTimer({
      timeLimit: session.gameSession.timeLimit,
      onTimeLimitReached: session.timerControl.onTimeLimitReached,
      isActive: session.timerControl.isActive,
    });
    useFinishRedirect({
      isFinished: session.gameSession.isFinished,
      finalResult: session.gameSession.finalResult,
      elapsedMs,
      slug: "jantou-fu",
      resultPath: "/practice/jantou-fu/result",
      onFinish,
    });
    return { session, onFinish, elapsedMs };
  }

  it("ChallengeShell 相当（useGameTimer 経由）で 3ミスパスでも grant が付く", async () => {
    // 実機の savePracticeResult のように microtask を跨いだ後に grant を返す
    const onFinishImpl = vi.fn(async () => {
      // 2 段階の microtask（内部 await 相当）
      await Promise.resolve();
      await Promise.resolve();
      return { grant: "cr-shell-gameover" };
    });
    const { result } = renderHook(() => useShellLike(onFinishImpl));

    completeCountdown();

    // プレイ開始後、タイマーが 100ms 単位で elapsedMs を更新する状況を作る
    act(() => {
      vi.advanceTimersByTime(300);
    });

    // 3回連続で不正解 → mistakeLimit = 3 到達
    for (let i = 0; i < 3; i++) {
      act(() => {
        result.current.session.gameSession.handleAnswer(false, () => undefined);
      });
      // feedback 中も useGameTimer は動き続けるため時間を進める
      act(() => {
        vi.advanceTimersByTime(800);
      });
    }

    // onFinish 内部の await を十分に flush する
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        await Promise.resolve();
      });
    }

    expect(result.current.onFinish).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledTimes(1);
    const pushedUrl = routerPush.mock.calls[0]?.[0] as string;
    expect(pushedUrl).toContain("grant=cr-shell-gameover");
  });
});

describe("useFinishRedirect 対局の形式", () => {
  beforeEach(() => {
    routerPush.mockClear();
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  /** その URL で走り終えたことにして、遷移先の URL を返す */
  async function finishAt(
    url: string,
    slug: "score-calculation" | "score-table",
  ): Promise<URL> {
    window.history.replaceState(null, "", url);
    renderHook(() =>
      useFinishRedirect({
        isFinished: true,
        finalResult: {
          correctCount: 1,
          incorrectCount: 0,
          totalCount: 1,
          reason: "timeUp",
          finishedAt: 1,
        },
        elapsedMs: 0,
        slug,
        resultPath: `/practice/${slug}/result`,
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    return new URL(String(routerPush.mock.calls[0]?.[0]), "http://localhost");
  }

  it("三麻で走った回は、結果ページへ形式を引き継ぐ", async () => {
    const url = await finishAt(
      "/practice/score-calculation/play?table=sanma-mahjong-soul",
      "score-calculation",
    );
    expect(url.searchParams.get("table")).toBe("sanma-mahjong-soul");
  });

  it("四麻の回には形式を付けない（指定なし・不正値）", async () => {
    const plain = await finishAt(
      "/practice/score-calculation/play",
      "score-calculation",
    );
    expect(plain.searchParams.has("table")).toBe(false);
    routerPush.mockClear();

    const invalid = await finishAt(
      "/practice/score-calculation/play?table=bogus",
      "score-calculation",
    );
    expect(invalid.searchParams.has("table")).toBe(false);
  });

  it("三麻に対応していない練習では、指定があっても付けない", async () => {
    const url = await finishAt(
      "/practice/score-table/play?table=sanma-tenhou",
      "score-table",
    );
    expect(url.searchParams.has("table")).toBe(false);
  });
});
