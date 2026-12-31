import { relatedPracticeHref } from "@mahjong-scoring/features/practice/related-practice";
import { agariArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import {
  cleanup,
  act,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routerPush, setSearchParams } from "@/test/navigation-mock";
import type { PinnedProblem } from "../../_hooks/use-score-board-question";
import type { ScorePracticeModeFlags } from "@mahjong-scoring/features/practice/score/generator-options";

// driver.js は実際には起動せず、「?」から渡った手順と drive() の呼び出しだけを見る
const { driverMock, driveMock } = vi.hoisted(() => {
  const drive = vi.fn();
  const driver = vi.fn((_config: { steps: readonly unknown[] }) => ({
    drive,
    destroy: vi.fn(),
    // SpotlightTour はツアー中の click を捕捉してこれを引く。無いと後続の
    // テストの click で未処理の例外になる
    getActiveElement: vi.fn<() => Element | undefined>(),
  }));
  return { driverMock: driver, driveMock: drive };
});
vi.mock("driver.js", () => ({ driver: driverMock }));

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock("next-intl", async () => await import("@/test/intl-mock"));
// 盤面は手牌の見せ方を決める Provider の中にある。Provider がログイン状態を読む
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
// 役の欄（YakuSelect）は features の共有フックが use-intl から辞書を読む
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock(
  "../../_actions/begin-practice-question",
  async () => await import("@/test/begin-practice-question-mock"),
);

const { beginPracticeQuestion, peekPracticeQuota } =
  await import("@/test/begin-practice-question-mock");
const { AgariScoreBoard } = await import("./agari-score-board");
const { useAgariScoreStore } = await import("../_hooks/use-agari-score-store");
const { useAgariScoreSettingsStore } =
  await import("../_hooks/use-agari-score-settings-store");
const { useTableModeStore } = await import("@/app/_hooks/use-table-mode");
const { useTrainingSettingsStore } =
  await import("@/app/_hooks/use-training-settings-store");
const { _resetPracticeQuota, usePracticeQuotaStore } =
  await import("../../_hooks/use-practice-quota");
const { AGARI_SCORE_TOUR_ID } = await import("../_lib/tour-ids");
const { PRACTICE_SCROLL_ANCHOR_ID } = await import("../../_lib/scroll-anchor");
const { hasMentsuBreakdown } =
  await import("@mahjong-scoring/features/board/mentsu-breakdown");

const LAST_FREE = {
  success: true,
  allowed: true,
  remaining: 0,
  limit: 5,
  signedIn: true,
  benefits: [],
} as const;

/**
 * React が DOM ノードに控えている props から onClick を取り出す。disabled の
 * ボタンは React が click を捨てるので、処理そのものを呼ぶときに使う
 */
function reactOnClickOf(node: Element): () => void {
  const key = Object.keys(node).find((k) => k.startsWith("__reactProps$"));
  const props = key
    ? (node as unknown as Record<string, { onClick?: () => void }>)[key]
    : undefined;
  if (!props?.onClick) throw new Error("onClick が付いていない");
  return props.onClick;
}

/** 答え方（すべてオフが既定）。盤面はクエリではなく保存した設定ストアから読む */
const ANSWER_MODE_OFF: ScorePracticeModeFlags = {
  requireYaku: false,
  requireHanFu: false,
  exactHan: false,
  requireFuForMangan: false,
};

/** 保存した答え方を設定する（指定しないものはオフ） */
function setAnswerMode(mode: Partial<ScorePracticeModeFlags>) {
  useAgariScoreSettingsStore.setState({ ...ANSWER_MODE_OFF, ...mode });
}

/** クエリを与えて盤面をマウントする（問題生成は effect 内なので act で包む） */
async function visit(query: string) {
  setSearchParams(query);
  await act(async () => {
    render(<AgariScoreBoard />);
  });
}

describe("AgariScoreBoard", () => {
  beforeEach(() => {
    driverMock.mockClear();
    driveMock.mockClear();
    cleanup();
    beginPracticeQuestion.mockClear();
    peekPracticeQuota.mockClear();
    _resetPracticeQuota();
    useAgariScoreStore.getState().setQuestion(undefined);
    setAnswerMode({});
  });

  it("無料枠を使い切っていれば問題を作らずペイウォールを出す", async () => {
    beginPracticeQuestion.mockResolvedValueOnce({
      success: true,
      allowed: false,
      remaining: 0,
      limit: 1,
      signedIn: false,
      benefits: [],
    });
    useAgariScoreStore.getState().setQuestion(undefined);

    await visit("");

    expect(useAgariScoreStore.getState().currentQuestion).toBeUndefined();
    expect(screen.getByText("perksTitle")).toBeDefined();
    // 未ログインは先にログインを勧め、料金ページは二の次
    expect(screen.getByRole("link", { name: "signInCta" })).toBeDefined();
    expect(screen.getByRole("link", { name: "planCta" })).toBeDefined();
  });

  it("問題を作る前に無料枠の消費を 1 回だけ聞く", async () => {
    await visit("ranges=non");
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    expect(beginPracticeQuestion).toHaveBeenCalledWith("agari-score");
  });

  // ゲートは重なった要求を弾かず返事を捨てるだけなので、要求が 2 回届けば
  // ログイン済みの無料枠は 2 回減る。ボタンの disabled が外れても（部品の
  // 差し替え等）処理側で止まることを確かめる。React は DOM の属性ではなく
  // props の disabled を見て click を捨てるので、属性を外して押しても
  // 処理に届かない。ボタンに付いた onClick を直接呼んで、処理自身が
  // 確認中を弾くことを見る
  it("返事を待つ間に「次の問題へ」を重ねて押しても、無料枠の消費は 1 回だけ聞く", async () => {
    await visit("");
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    act(() => {
      useAgariScoreStore.getState().revealAnswer();
    });

    let release: (() => void) | undefined;
    beginPracticeQuestion.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ ...LAST_FREE, remaining: 2 });
        }),
    );
    const next = screen.getByRole("button", { name: "result.next" });
    fireEvent.click(next);
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);
    expect(next).toHaveProperty("disabled", true);

    act(() => {
      reactOnClickOf(next)();
    });
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);

    await act(async () => release?.());
    expect(useAgariScoreStore.getState().isAnswered).toBe(false);
    // 回答欄（フォーム）が出ている
    expect(document.querySelector("form")).not.toBeNull();
  });

  it("クエリの出題条件をストアへ移してから問題を作る", async () => {
    await visit("yaku=chiitoitsu&ranges=non");

    const { options, currentQuestion } = useAgariScoreStore.getState();
    expect(options.requiredYaku).toEqual(["七対子"]);
    expect(options.allowedRanges).toEqual(["nonMangan"]);
    expect(currentQuestion).toBeDefined();
  });

  // ストアはモジュールスコープで、練習ページを離れても破棄されない。
  // 空に戻すのは設定画面の「開始」だけなので、教本のリンクから入り直す経路では
  // 必ず前回の問題が残った状態で再訪する
  it("前回の問題が残っていても、入り直せば新しい条件で作り直す", async () => {
    await visit("");
    const previous = useAgariScoreStore.getState().currentQuestion;
    expect(previous).toBeDefined();

    // 「開始」を経由せずに離脱して、教本から条件付きで入り直す
    cleanup();
    await visit("yaku=chiitoitsu&ranges=non");

    const { options, currentQuestion } = useAgariScoreStore.getState();
    expect(options.requiredYaku).toEqual(["七対子"]);
    expect(currentQuestion).not.toBe(previous);
  });

  // 生成はサーバーの許可を待ってから走る。返事が届くまでの間、前回の問題を
  // 新しい条件の盤面に出さない（遅い回線では前回の問題に答えられてしまう）
  it("入り直したら、サーバーの返事を待つ間も前回の問題を出さない", async () => {
    await visit("");
    expect(useAgariScoreStore.getState().currentQuestion).toBeDefined();

    let release: (() => void) | undefined;
    beginPracticeQuestion.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              success: true,
              allowed: true,
              remaining: "unlimited",
              limit: "unlimited",
              signedIn: true,
              benefits: [],
            });
        }),
    );
    cleanup();
    await visit("yaku=chiitoitsu&ranges=non");

    expect(useAgariScoreStore.getState().currentQuestion).toBeUndefined();
    expect(document.querySelector("form")).toBeNull();

    await act(async () => release?.());
    expect(useAgariScoreStore.getState().currentQuestion).toBeDefined();
  });

  // 同じ play のままクエリだけ変わる遷移（平和の練習 → 七対子の練習）。
  // コンポーネントは再マウントされないため、マウント一度きりの初期化では効かない
  it("マウントしたままクエリが変わっても条件を入れ替える", async () => {
    const { rerender } = render(<AgariScoreBoard />);
    await act(async () => {
      setSearchParams("yaku=pinfu");
      rerender(<AgariScoreBoard />);
    });
    expect(useAgariScoreStore.getState().options.requiredYaku).toEqual([
      "平和",
    ]);

    await act(async () => {
      setSearchParams("yaku=chiitoitsu");
      rerender(<AgariScoreBoard />);
    });
    expect(useAgariScoreStore.getState().options.requiredYaku).toEqual([
      "七対子",
    ]);
  });

  it("入り直したら前回の練習の成績は持ち越さない", async () => {
    await visit("");
    act(() => {
      useAgariScoreStore.setState({ stats: { total: 7, correct: 5 } });
    });

    cleanup();
    await visit("yaku=chiitoitsu");

    expect(useAgariScoreStore.getState().stats).toEqual({
      total: 0,
      correct: 0,
    });
  });

  // 盤面を離れて戻ってきた経路（「制限なしで続けるには」で料金ページを見て
  // ブラウザバック等）。ストアに同じ条件の問題が残っているので、消費し直さず
  // 解答中の問題を続ける
  describe("同じ条件で戻ってきたとき", () => {
    it("消費し直さず、問題・成績・残数の表示を引き継ぐ", async () => {
      beginPracticeQuestion.mockResolvedValueOnce({
        ...LAST_FREE,
        remaining: 2,
      });
      await visit("ranges=non");
      const question = useAgariScoreStore.getState().currentQuestion;
      expect(question).toBeDefined();
      act(() => {
        useAgariScoreStore.setState({ stats: { total: 2, correct: 1 } });
      });
      peekPracticeQuota.mockResolvedValueOnce({ ...LAST_FREE, remaining: 2 });

      cleanup();
      await visit("ranges=non");

      expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
      const state = useAgariScoreStore.getState();
      expect(state.currentQuestion).toBe(question);
      expect(state.stats).toEqual({ total: 2, correct: 1 });
      // 回答欄（フォーム）が出ている
      expect(document.querySelector("form")).not.toBeNull();
      expect(screen.getByText("remaining")).toBeDefined();
    });

    it("最後の 1 問（残り 0）でも、戻ればその問題を続けられる", async () => {
      beginPracticeQuestion.mockResolvedValueOnce(LAST_FREE);
      await visit("");
      const question = useAgariScoreStore.getState().currentQuestion;

      cleanup();
      await visit("");

      expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
      expect(useAgariScoreStore.getState().currentQuestion).toBe(question);
      expect(screen.queryByText("perksTitle")).toBeNull();
    });

    it("残数と特典は消費しない問い合わせで取り直す", async () => {
      beginPracticeQuestion.mockResolvedValueOnce({
        ...LAST_FREE,
        remaining: 2,
      });
      await visit("");
      peekPracticeQuota.mockResolvedValueOnce({
        ...LAST_FREE,
        remaining: "unlimited",
        limit: "unlimited",
        benefits: ["unlimited_practice", "practice_tools"],
      });

      cleanup();
      await visit("");

      expect(peekPracticeQuota).toHaveBeenCalledWith("agari-score");
      expect(
        usePracticeQuotaStore.getState().menus["agari-score"]?.gate,
      ).toEqual({
        kind: "open",
        remaining: "unlimited",
        limit: "unlimited",
        benefits: ["unlimited_practice", "practice_tools"],
      });
      expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    });

    it("返事を待つ間に離れても、戻ったときに聞き直さず、届いた問題を続ける", async () => {
      let release: (() => void) | undefined;
      beginPracticeQuestion.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = () => resolve({ ...LAST_FREE, remaining: 2 });
          }),
      );
      await visit("");
      expect(useAgariScoreStore.getState().currentQuestion).toBeUndefined();

      cleanup();
      await visit("");
      expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);

      await act(async () => release?.());
      expect(useAgariScoreStore.getState().currentQuestion).toBeDefined();
      // 回答欄（フォーム）が出ている
      expect(document.querySelector("form")).not.toBeNull();
    });

    it("上限で止まっていたら聞き直す（ペイウォールからログインして戻る経路）", async () => {
      beginPracticeQuestion.mockResolvedValueOnce({
        ...LAST_FREE,
        allowed: false,
        signedIn: false,
        limit: 1,
      });
      await visit("");
      expect(screen.getByText("perksTitle")).toBeDefined();

      cleanup();
      await visit("");

      expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);
      expect(useAgariScoreStore.getState().currentQuestion).toBeDefined();
      expect(screen.queryByText("perksTitle")).toBeNull();
    });

    it("設定画面の「開始」を通れば、同じ条件でも新しい問題を作る", async () => {
      await visit("ranges=non");
      const previous = useAgariScoreStore.getState().currentQuestion;

      // 「開始」はストアを空に戻してから play へ遷移する（score-setup-form）
      cleanup();
      useAgariScoreStore.getState().setQuestion(undefined);
      await visit("ranges=non");

      expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);
      expect(useAgariScoreStore.getState().currentQuestion).not.toBe(previous);
    });
  });

  // 出題文の横の「?」が照らす要素。役の欄は設定で役の回答を求めるときだけ
  // 描かれ、ツアーは無いものを飛ばす（印が無いことで飛ばされる）
  describe("ヒント（面子分解）", () => {
    it("回答中もヒントとして開け、答え合わせでは同じ入口が面子分解に戻る", async () => {
      await visit("yaku=pinfu");

      expect(
        screen.getByRole("button", { name: "mentsuBreakdownHint" }),
      ).toBeDefined();
      act(() => {
        useAgariScoreStore.getState().revealAnswer();
      });
      expect(
        screen.queryByRole("button", { name: "mentsuBreakdownHint" }),
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: "mentsuBreakdown" }),
      ).toBeDefined();
    });

    it("分解を持たない手（七対子）ではヒントを出さない", async () => {
      await visit("yaku=chiitoitsu&ranges=non");

      expect(
        screen.queryByRole("button", { name: "mentsuBreakdownHint" }),
      ).toBeNull();
    });
  });

  describe("ヘルプツアー", () => {
    interface DriverStep {
      readonly element: Element;
      readonly popover: { readonly description: string };
    }

    /** 「?」を押し、driver.js に渡った手順を返す */
    function startTour(): readonly DriverStep[] {
      fireEvent.click(screen.getByLabelText("label"));
      expect(driverMock).toHaveBeenCalledTimes(1);
      expect(driveMock).toHaveBeenCalledTimes(1);
      const config = driverMock.mock.calls[0]?.[0];
      if (!config) throw new Error("driver に設定が渡っていない");
      return config.steps as readonly DriverStep[];
    }

    const tourIdsOf = (steps: readonly DriverStep[]) =>
      steps.map((step) => step.element.getAttribute("data-tour-id"));

    /**
     * 盤面の次に照らすヒント。問題は乱数で作るので、分解を持たない手
     * （七対子・国士無双）が出た回はヒントが無く、ツアーも飛ばす
     */
    const hintStep = () => {
      const question = useAgariScoreStore.getState().currentQuestion;
      if (!question) throw new Error("問題ができていない");
      return hasMentsuBreakdown(question.tehai, question)
        ? [AGARI_SCORE_TOUR_ID.hint]
        : [];
    };

    it("既定の設定では翻数・符の欄と回答ボタンが無く、盤面・点数・入力方式の切り替え・回答する項目の切り替え・開示の順に照らす", async () => {
      // 点数だけを問う設定は選んだ時点で送るので、回答ボタンが無い
      await visit("");

      expect(tourIdsOf(startTour())).toEqual([
        AGARI_SCORE_TOUR_ID.board,
        ...hintStep(),
        AGARI_SCORE_TOUR_ID.score,
        AGARI_SCORE_TOUR_ID.scoreInput,
        AGARI_SCORE_TOUR_ID.answerSettings,
        AGARI_SCORE_TOUR_ID.reveal,
      ]);
    });

    it("翻数と符も答える設定では盤面・各欄・回答・開示の順に照らす", async () => {
      setAnswerMode({ requireHanFu: true });
      await visit("");

      expect(tourIdsOf(startTour())).toEqual([
        AGARI_SCORE_TOUR_ID.board,
        ...hintStep(),
        AGARI_SCORE_TOUR_ID.han,
        AGARI_SCORE_TOUR_ID.fu,
        AGARI_SCORE_TOUR_ID.score,
        AGARI_SCORE_TOUR_ID.scoreInput,
        AGARI_SCORE_TOUR_ID.answerSettings,
        AGARI_SCORE_TOUR_ID.submit,
        AGARI_SCORE_TOUR_ID.reveal,
      ]);
    });

    it("役の回答を求める設定では役の欄も照らす", async () => {
      setAnswerMode({ requireYaku: true, requireHanFu: true });
      await visit("");

      expect(tourIdsOf(startTour())).toEqual([
        AGARI_SCORE_TOUR_ID.board,
        ...hintStep(),
        AGARI_SCORE_TOUR_ID.yaku,
        AGARI_SCORE_TOUR_ID.han,
        AGARI_SCORE_TOUR_ID.fu,
        AGARI_SCORE_TOUR_ID.score,
        AGARI_SCORE_TOUR_ID.scoreInput,
        AGARI_SCORE_TOUR_ID.answerSettings,
        AGARI_SCORE_TOUR_ID.submit,
        AGARI_SCORE_TOUR_ID.reveal,
      ]);
    });

    it("盤面の印は包む div ではなく盤面の要素に付く（<sm の負のマージンが効く）", async () => {
      await visit("");

      const board = document.querySelector(
        `[data-tour-id="${AGARI_SCORE_TOUR_ID.board}"]`,
      );
      expect(board?.className).toContain("bg-table");
    });

    // 翻数と符の説明は出題設定で変わる。設定と違う操作を案内すると、
    // 従った人が回答できなくなる
    it("翻数と符を答える既定の設定では満貫以上を区分で答え、符が不要と案内する", async () => {
      setAnswerMode({ requireHanFu: true });
      await visit("");

      const descriptions = startTour().map((s) => s.popover.description);
      expect(descriptions).toContain("han.description");
      expect(descriptions).toContain("fu.description");
    });

    it("5翻以上も翻数で答え、満貫でも符を答える設定では、それに合わせて案内する", async () => {
      setAnswerMode({
        requireHanFu: true,
        exactHan: true,
        requireFuForMangan: true,
      });
      await visit("");

      const descriptions = startTour().map((s) => s.popover.description);
      expect(descriptions).toContain("han.descriptionExact");
      expect(descriptions).toContain("fu.descriptionRequired");
    });

    it("答え合わせの段階では「?」を出さない", async () => {
      await visit("");
      act(() => {
        useAgariScoreStore.getState().revealAnswer();
      });

      expect(screen.queryByLabelText("label")).toBeNull();
    });
  });
});

describe("関連問題URLからの出題", () => {
  it("指定された盤面を回数確認後に出し、戻ってきても再消費しない", async () => {
    cleanup();
    _resetPracticeQuota();
    beginPracticeQuestion.mockClear();
    useAgariScoreStore.getState().generateNewQuestion();
    const original = useAgariScoreStore.getState().currentQuestion!;
    const request = agariArchiveRequestOf(original);
    const query = relatedPracticeHref(request).split("?")[1];
    useAgariScoreStore.getState().setQuestion(undefined);
    setSearchParams(query);
    await act(async () => {
      render(<AgariScoreBoard />);
    });
    const restored = useAgariScoreStore.getState().currentQuestion!;
    expect(agariArchiveRequestOf(restored)).toEqual(request);
    expect(useAgariScoreStore.getState().isRelatedQuestion).toBe(true);
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    cleanup();
    await act(async () => {
      render(<AgariScoreBoard />);
    });
    expect(useAgariScoreStore.getState().currentQuestion).toBe(restored);
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    cleanup();
    setSearchParams("");
  });
});

describe("回答する項目（答え方）", () => {
  beforeEach(() => {
    cleanup();
    beginPracticeQuestion.mockClear();
    _resetPracticeQuota();
    useAgariScoreStore.getState().setQuestion(undefined);
    setAnswerMode({});
  });

  /** 翻数の欄（翻数と符も答える設定のときだけある） */
  const hanField = () =>
    document.querySelector(`[data-tour-id="${AGARI_SCORE_TOUR_ID.han}"]`);

  /** 見出しの切り替えボタンからモーダルを開き、そのトグル（チェックボックス）を返す */
  function openAnswerSettings(): readonly HTMLElement[] {
    fireEvent.click(screen.getByLabelText("answerSettings.label"));
    return within(screen.getByRole("dialog")).getAllByRole("checkbox");
  }
  /** モーダルの「翻数と符も回答する」（役の次の 2 つ目） */
  const hanFuToggle = (toggles: readonly HTMLElement[]) => {
    const toggle = toggles[1];
    if (!toggle) throw new Error("翻数と符のトグルが無い");
    return toggle;
  };

  /** 関連問題のリンク（`relatedPracticeHref`）のクエリで盤面を開く */
  async function visitRelated() {
    useAgariScoreStore.getState().generateNewQuestion();
    const original = useAgariScoreStore.getState().currentQuestion!;
    const query = relatedPracticeHref(agariArchiveRequestOf(original)).split(
      "?",
    )[1];
    useAgariScoreStore.getState().setQuestion(undefined);
    await visit(query);
  }

  it("関連問題のリンクから開いても、保存した答え方がオフなら翻数・符の欄を出さない", async () => {
    await visitRelated();
    expect(useAgariScoreStore.getState().isRelatedQuestion).toBe(true);
    expect(hanField()).toBeNull();
  });

  it("関連問題のリンクから開いても、保存した答え方がオンなら翻数・符の欄を出す", async () => {
    setAnswerMode({ requireHanFu: true });
    await visitRelated();
    expect(useAgariScoreStore.getState().isRelatedQuestion).toBe(true);
    expect(hanField()).not.toBeNull();
  });

  // 切り替えは出題ではない。問題を作り直す・成績を戻す・無料枠を消費すると、
  // 答え方を変えるたびに練習が振り出しに戻る
  it("回答中に切り替えると回答欄がその場で作り直され、問題・成績・無料枠の消費は変わらない", async () => {
    await visit("");
    act(() => {
      useAgariScoreStore.setState({ stats: { total: 3, correct: 2 } });
    });
    const { currentQuestion, questionSeq } = useAgariScoreStore.getState();
    const formBefore = document.querySelector("form");
    expect(hanField()).toBeNull();

    fireEvent.click(hanFuToggle(openAnswerSettings()));

    expect(useAgariScoreSettingsStore.getState().requireHanFu).toBe(true);
    expect(hanField()).not.toBeNull();
    expect(document.querySelector("form")).not.toBe(formBefore);
    const after = useAgariScoreStore.getState();
    expect(after.currentQuestion).toBe(currentQuestion);
    expect(after.questionSeq).toBe(questionSeq);
    expect(after.stats).toEqual({ total: 3, correct: 2 });
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    expect(screen.getByText("answerSettings.noteAnswering")).toBeDefined();
  });

  // 答え合わせの表は判定したときの答え方で描く。新しい答え方で描くと、
  // 問われていなかった欄が不正解に見える
  it("答え合わせ中に切り替えても表示中の結果表は変わらず、次の問題から効く", async () => {
    setAnswerMode({ requireHanFu: true });
    await visit("");
    // 翻数と符も答えた回答を採点する。翻数と符を問わない答え方で描き直すと、
    // 「あなたの回答」の翻数・符の行が未回答の印に変わる
    act(() => {
      useAgariScoreStore.getState().submitAnswer(
        {
          han: 1,
          fu: 30,
          score: 1000,
          scoreFromKo: 300,
          scoreFromOya: 500,
          yakus: [],
        },
        { ...ANSWER_MODE_OFF, requireHanFu: true },
      );
    });
    expect(useAgariScoreStore.getState().isAnswered).toBe(true);
    expect(screen.queryAllByText("result.unanswered")).toHaveLength(0);
    const board = document.getElementById(PRACTICE_SCROLL_ANCHOR_ID);
    if (!board) throw new Error("盤面が無い");
    const resultBefore = board.innerHTML;

    fireEvent.click(hanFuToggle(openAnswerSettings()));

    expect(useAgariScoreSettingsStore.getState().requireHanFu).toBe(false);
    expect(screen.getByText("answerSettings.noteAnswered")).toBeDefined();
    expect(board.innerHTML).toBe(resultBefore);
    expect(screen.queryAllByText("result.unanswered")).toHaveLength(0);

    // 下端の「閉じる」（見出しの × と同じ名前）
    const closeButtons = within(screen.getByRole("dialog")).getAllByRole(
      "button",
      { name: "close" },
    );
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "result.next" }));
    });
    expect(useAgariScoreStore.getState().isAnswered).toBe(false);
    expect(hanField()).toBeNull();
  });
});

// 問題ページの盤面。URL が指す 1 問だけを、無料枠を通さずに解かせる
describe("固定の問題（pinnedProblem）", () => {
  beforeEach(() => {
    cleanup();
    beginPracticeQuestion.mockClear();
    peekPracticeQuota.mockClear();
    routerPush.mockClear();
    _resetPracticeQuota();
    setSearchParams("");
    useAgariScoreStore.getState().setQuestion(undefined);
  });

  /** 固定する盤面を 1 つ作り、ストアは空に戻す */
  function makePinned() {
    useAgariScoreStore.getState().generateNewQuestion();
    const original = useAgariScoreStore.getState().currentQuestion;
    if (!original) throw new Error("問題を作れなかった");
    const request = agariArchiveRequestOf(original);
    useAgariScoreStore.getState().setQuestion(undefined);
    return {
      request,
      pinnedProblem: {
        problem: JSON.stringify(request),
        key: "problem:test0001",
        publicId: "0123456789abcdef",
      },
    };
  }

  async function visitPinned(pinnedProblem: PinnedProblem) {
    await act(async () => {
      render(<AgariScoreBoard pinnedProblem={pinnedProblem} />);
    });
  }

  /** 今の盤面が固定した問題か */
  function expectPinnedQuestion(request: unknown) {
    const { currentQuestion } = useAgariScoreStore.getState();
    if (!currentQuestion) throw new Error("問題が無い");
    expect(agariArchiveRequestOf(currentQuestion)).toEqual(request);
  }

  it("出題の許可も残数も聞かずに、その盤面の問題を出す", async () => {
    const { request, pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);

    expectPinnedQuestion(request);
    expect(screen.getByText("revealButton")).toBeDefined();
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
    expect(peekPracticeQuota).not.toHaveBeenCalled();
    expect(screen.queryByText("remaining")).toBeNull();
  });

  it("三麻の盤面は、四麻のモードでも端末の三麻のルールで出し、答え合わせで共有でき、次も三麻へ進む", async () => {
    useAgariScoreStore.getState().applyPracticeQuery("", { sanma: "tenhou" });
    const { request, pinnedProblem } = makePinned();
    useAgariScoreStore.getState().applyPracticeQuery("", { sanma: undefined });
    useAgariScoreStore.getState().setQuestion(undefined);
    useTableModeStore.setState({
      tableFormat: "yonma",
      sanmaRule: "mahjongSoul",
    });

    await visitPinned(pinnedProblem);
    expectPinnedQuestion(request);
    expect(useAgariScoreStore.getState().currentQuestion?.sanma?.rule).toBe(
      "mahjongSoul",
    );

    expect(screen.queryByText("button")).toBeNull();
    fireEvent.click(screen.getByText("revealButton"));
    expect(screen.getByText("button")).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "result.next" }));
    });
    expect(routerPush).toHaveBeenCalledExactlyOnceWith(
      "/practice/agari-score/play?table=sanma-mahjong-soul",
    );
    useTableModeStore.setState({ sanmaRule: "tenhou" });
  });

  it("無料枠を使い切った後でも、ペイウォールにせず問題を出す", async () => {
    const { request, pinnedProblem } = makePinned();
    beginPracticeQuestion.mockResolvedValueOnce({
      success: true,
      allowed: false,
      remaining: 0,
      limit: 1,
      signedIn: false,
      benefits: [],
    });
    await act(async () => {
      render(<AgariScoreBoard />);
    });
    expect(screen.getByText("perksTitle")).toBeDefined();

    cleanup();
    await visitPinned(pinnedProblem);

    expect(screen.queryByText("perksTitle")).toBeNull();
    expect(screen.getByText("revealButton")).toBeDefined();
    expectPinnedQuestion(request);
  });

  it("URL のクエリの条件と盤面は読まない", async () => {
    const { request, pinnedProblem } = makePinned();
    setSearchParams("ranges=non&measure=1&problem=broken");
    await visitPinned(pinnedProblem);

    expectPinnedQuestion(request);
    expect(useAgariScoreStore.getState().options.allowedRanges).toHaveLength(2);
  });

  it("「次の問題へ」はその場で出題せず、同じ練習の play へ移る", async () => {
    const { request, pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    act(() => {
      useAgariScoreStore.getState().revealAnswer();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "result.next" }));
    });

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith("/practice/agari-score/play");
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
    expectPinnedQuestion(request);
  });

  it("離れて戻っても作り直さず、解答中の状態を保つ", async () => {
    const { pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    const { currentQuestion, questionSeq } = useAgariScoreStore.getState();
    act(() => {
      useAgariScoreStore.getState().revealAnswer();
    });

    cleanup();
    await visitPinned(pinnedProblem);

    const state = useAgariScoreStore.getState();
    expect(state.currentQuestion).toBe(currentQuestion);
    expect(state.questionSeq).toBe(questionSeq);
    expect(state.isAnswered).toBe(true);
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
  });

  it("組み立てられない盤面は出題できない案内を出し、ランダムな問題に差し替えない", async () => {
    await visitPinned({
      problem: "{}",
      key: "problem:test0002",
      publicId: "fedcba9876543210",
    });

    expect(screen.getByText("related.unavailable")).toBeDefined();
    expect(useAgariScoreStore.getState().currentQuestion).toBeUndefined();
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
  });

  // 自動で次へ進むと、URL が指す問題の答え合わせを見ないまま離れてしまう
  it("正解で自動的に次へ進む設定でも、固定の問題では進まない", async () => {
    useTrainingSettingsStore.setState({ autoAdvanceOnCorrect: true });
    // 正解の点数を選ぶ操作は省き、どの点数を押しても正解と判定させる
    const original = {
      submitAnswer: useAgariScoreStore.getState().submitAnswer,
    };
    useAgariScoreStore.setState({
      submitAnswer: (answer, mode) => {
        original.submitAnswer(answer, mode);
        useAgariScoreStore.setState((state) => ({
          judgementResult: state.judgementResult && {
            ...state.judgementResult,
            isCorrect: true,
          },
        }));
      },
    });
    const answerCorrectly = async () => {
      const tile = [...document.querySelectorAll("form button")].find((b) =>
        /^\d/.test(b.textContent ?? ""),
      );
      if (!tile) throw new Error("点数のタイルが無い");
      await act(async () => {
        fireEvent.click(tile);
      });
    };
    try {
      // 対照: play では正解すると次の 1 問を聞く
      await act(async () => {
        render(<AgariScoreBoard />);
      });
      await answerCorrectly();
      expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);

      cleanup();
      useAgariScoreStore.getState().setQuestion(undefined);
      beginPracticeQuestion.mockClear();
      const { request, pinnedProblem } = makePinned();
      await visitPinned(pinnedProblem);
      await answerCorrectly();

      expect(beginPracticeQuestion).not.toHaveBeenCalled();
      expect(routerPush).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "result.next" })).toBeDefined();
      expectPinnedQuestion(request);
    } finally {
      useTrainingSettingsStore.setState(
        useTrainingSettingsStore.getInitialState(),
      );
      useAgariScoreStore.setState(original);
    }
  });

  // 「次の問題へ」で play へ移り、返事が届く前にブラウザで戻る経路
  it("play の返事が戻った後に届いても、固定の問題を差し替えない", async () => {
    const { request, pinnedProblem } = makePinned();
    let release: (() => void) | undefined;
    beginPracticeQuestion.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              success: true,
              allowed: true,
              remaining: 2,
              limit: 3,
              signedIn: true,
              benefits: [],
            });
        }),
    );
    await act(async () => {
      render(<AgariScoreBoard />);
    });
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);

    cleanup();
    await visitPinned(pinnedProblem);
    const { currentQuestion } = useAgariScoreStore.getState();
    await act(async () => release?.());

    expect(useAgariScoreStore.getState().currentQuestion).toBe(currentQuestion);
    expectPinnedQuestion(request);
    expect(screen.queryByText("remaining")).toBeNull();
  });

  it("play へ移ると、play は自分の条件で許可を聞いて作り直す", async () => {
    const { pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    const pinned = useAgariScoreStore.getState().currentQuestion;

    cleanup();
    await act(async () => {
      render(<AgariScoreBoard />);
    });

    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    const state = useAgariScoreStore.getState();
    expect(state.currentQuestion).toBeDefined();
    expect(state.currentQuestion).not.toBe(pinned);
    expect(state.isRelatedQuestion).toBe(false);
  });
});
