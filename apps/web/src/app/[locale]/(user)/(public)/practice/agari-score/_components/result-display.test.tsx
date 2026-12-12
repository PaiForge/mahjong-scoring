import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent, within } from "@testing-library/react";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import type {
  ScoreQuestion,
  UserAnswer,
  JudgementResult,
} from "@mahjong-scoring/core";
import { ResultDisplay } from "./result-display";

// 役名は yakuNames の日本語の辞書で引く（日本語の表示が core の役名のままであることも見る）
vi.mock(
  "next-intl",
  async () => await import("../../_lib/yaku-names-intl-mock"),
);
// 点数表モーダルの切り替え（features のフック）が use-intl の辞書を引く
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

/**
 * 白・混一色・三暗刻が成立した子のロン（メンツモを1つ余分に選んだ回答）。
 * 早見表に載る役（混一色）・カードがまとめられている役（役牌 白）・
 * 早見表に載らない状況役（門前清自摸和）が1問に揃う。
 */
const question = {
  tehai: { closed: [], exposed: [] },
  agariHai: 0,
  isTsumo: false,
  jikaze: 28,
  bakaze: 27,
  doraMarkers: [],
  answer: {
    han: 6,
    fu: 40,
    scoreLevel: "Normal",
    payment: { type: "ron", amount: 12000 },
  },
  yakuDetails: [
    { name: "役牌 白", han: 1 },
    { name: "混一色", han: 3 },
    { name: "三暗刻", han: 2 },
  ],
  fuDetails: [],
} as unknown as ScoreQuestion;

const userAnswer: UserAnswer = {
  han: 6,
  fu: 40,
  score: 12000,
  yakus: ["門前清自摸和", "役牌 白", "混一色", "三暗刻"],
};

const result: JudgementResult = {
  isCorrect: false,
  isHanCorrect: true,
  isFuCorrect: true,
  isScoreCorrect: true,
  isYakuCorrect: false,
};

function renderResult() {
  return render(
    <ResultDisplay
      question={question}
      userAnswer={userAnswer}
      result={result}
      requireYaku
    />,
  );
}

/**
 * 開いているモーダルの見出し（intl モックは翻訳キーをそのまま返す）
 *
 * 中身にも見出しが並ぶ（役一覧の翻数セクション等）ため、先頭＝モーダル自身の
 * 見出しを見る。
 */
function openedModalTitle(): string | undefined {
  const dialog = screen.queryByRole("dialog");
  if (!dialog) return undefined;
  return within(dialog).getAllByRole("heading")[0]?.textContent ?? undefined;
}

describe("ResultDisplay", () => {
  it("最初はモーダルを開かない", () => {
    renderResult();

    expect(openedModalTitle()).toBeUndefined();
  });

  it("役をタップすると役一覧モーダルが開く", () => {
    renderResult();

    fireEvent.click(screen.getAllByText("混一色")[0]!);

    expect(openedModalTitle()).toBe("title");
  });

  it("牌まで含んだ役牌もタップできる（早見表の「役牌」へ寄せる）", () => {
    renderResult();

    fireEvent.click(screen.getAllByText("役牌 白")[0]!);

    expect(openedModalTitle()).toBe("title");
  });

  it("牌まで含んだ役牌の成立も、役一覧の「役牌」のカードに印を付ける", () => {
    renderResult();

    fireEvent.click(screen.getAllByText("役牌 白")[0]!);

    const dialog = screen.getByRole("dialog");
    const yakuhaiTitle = within(dialog).getByText("役牌", { exact: true });
    expect(yakuhaiTitle.parentElement?.textContent).toContain("inThisHand");
  });

  it("早見表に載らない状況役はタップ対象にしない", () => {
    renderResult();

    const chip = screen.getByText("門前清自摸和");

    expect(chip.tagName).toBe("SPAN");
  });

  it("正解の点数をタップすると点数表モーダルが開く", () => {
    renderResult();

    // 回答側にも同じ点数が出るので、押せる正解側（button）を選ぶ
    const correctScore = screen
      .getAllByText(/12000/)
      .find((el) => el.tagName === "BUTTON");

    fireEvent.click(correctScore!);

    expect(openedModalTitle()).toBe("pageTitle");
  });
});

describe("ResultDisplay の無回答", () => {
  it("開示でも「あなたの回答」列を残し、各行に未回答の印を出す（正解の列が動かない）", () => {
    render(<ResultDisplay question={question} requireYaku />);

    expect(
      screen.getByRole("columnheader", { name: "result.headers.answer" }),
    ).toBeTruthy();
    // 役・翻数・符・点数の 4 行
    expect(screen.getAllByText("result.unanswered")).toHaveLength(4);
  });

  it("answerSummary は翻数の行に不正解の記号付きで出し、他の行は未回答のまま", () => {
    render(<ResultDisplay question={question} answerSummary="役なし" />);

    const cell = screen.getByText("役なし", { exact: false });
    expect(
      cell.querySelector('[role="img"][aria-label="incorrect"]'),
    ).not.toBeNull();
    // 符・点数の 2 行
    expect(screen.getAllByText("result.unanswered")).toHaveLength(2);
  });
});

describe("ResultDisplay の翻数と符を問わない設定", () => {
  // 符の行が出るよう、符を持つ 4 翻 40 符にする
  const fuQuestion = {
    ...question,
    answer: { ...question.answer, han: 4 },
  } as unknown as ScoreQuestion;
  const scoreOnlyAnswer: UserAnswer = {
    han: undefined,
    fu: undefined,
    score: 12000,
    yakus: [],
  };

  it("翻数・符の行の「あなたの回答」は未回答の印にし、点数の行だけ判定を出す", () => {
    render(
      <ResultDisplay
        question={fuQuestion}
        userAnswer={scoreOnlyAnswer}
        result={{ ...result, isYakuCorrect: true, isCorrect: true }}
        requireHanFu={false}
      />,
    );

    // 翻数・符の 2 行（役の行は役を問わないので無い）
    expect(screen.getAllByText("result.unanswered")).toHaveLength(2);
    expect(screen.getAllByRole("img", { name: "correct" })).toHaveLength(1);
  });
});

describe("ResultDisplay の内訳", () => {
  // 跳満の question では符の行が出ないので、符を持つ 4 翻 40 符にする
  const fuQuestion = {
    ...question,
    answer: { ...question.answer, han: 4 },
    fuDetails: [
      { reason: "副底", fu: 20 },
      { reason: "門前ロン", fu: 10 },
      { reason: "カンチャン待ち", fu: 2 },
    ],
  } as unknown as ScoreQuestion;

  function renderWith(judgement: Partial<JudgementResult>) {
    return render(
      <ResultDisplay
        question={fuQuestion}
        userAnswer={userAnswer}
        result={{ ...result, ...judgement }}
      />,
    );
  }

  const toggle = () =>
    screen.getByRole("button", { name: "result.details.toggle" });

  it("入口 1 つで閉じた状態から始まり、押すと開く", () => {
    renderWith({});

    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("result.details.total")).toBeNull();
    // 翻数・符の内訳を別々の入口にしない
    expect(
      screen
        .getAllByRole("button")
        .filter((button) => button.hasAttribute("aria-expanded")),
    ).toHaveLength(1);

    fireEvent.click(toggle());

    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("result.details.total")).toBeTruthy();
  });

  it("翻数だけ間違えたときは、開くと翻数の内訳を選ぶ", () => {
    renderWith({ isHanCorrect: false, isFuCorrect: true });
    fireEvent.click(toggle());

    expect(screen.getByText("三暗刻")).toBeTruthy();
    expect(screen.queryByText("副底")).toBeNull();
  });

  it("符だけ間違えたときは符の内訳を選び、切り上げ後の符を最後に出す", () => {
    renderWith({ isHanCorrect: true, isFuCorrect: false });
    fireEvent.click(toggle());

    expect(screen.getByText("副底")).toBeTruthy();
    const roundedUp = screen.getByText("result.details.roundedUp");
    expect(roundedUp.textContent).toContain("40form.options.fuSuffix");
  });

  it("切り替えで翻数と符の内訳を行き来できる", () => {
    renderWith({ isHanCorrect: false, isFuCorrect: true });
    fireEvent.click(toggle());

    const fuTab = screen.getByRole("button", { name: /^form\.labels\.fu / });
    fireEvent.click(fuTab);

    expect(fuTab.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("副底")).toBeTruthy();
    expect(screen.queryByText("三暗刻")).toBeNull();
  });

  it("内訳が 1 種類なら切り替えを出さない", () => {
    // 符の内訳を持たない出題（翻数の内訳だけ）
    render(
      <ResultDisplay
        question={{ ...question, fuDetails: undefined }}
        userAnswer={userAnswer}
        result={result}
      />,
    );
    fireEvent.click(toggle());

    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
    expect(screen.getByText("result.details.total")).toBeTruthy();
  });

  it("符で満貫に届いた手（3翻70符）は、符の行が無くても符の内訳を出す", () => {
    render(
      <ResultDisplay
        question={
          {
            ...fuQuestion,
            answer: {
              ...question.answer,
              han: 3,
              fu: 70,
              scoreLevel: "Mangan",
            },
          } as unknown as ScoreQuestion
        }
        userAnswer={userAnswer}
        result={result}
      />,
    );
    // 満貫以上の要約行は従来どおり符を省く
    expect(screen.queryByText("form.labels.fu")).toBeNull();

    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: /^form\.labels\.fu / }));
    expect(screen.getByText("副底")).toBeTruthy();
  });

  it("5翻以上の手は符が点数に効かないので符の内訳を出さない", () => {
    render(
      <ResultDisplay
        question={
          {
            ...fuQuestion,
            answer: { ...question.answer, han: 5, scoreLevel: "Mangan" },
          } as unknown as ScoreQuestion
        }
        userAnswer={userAnswer}
        result={result}
      />,
    );
    fireEvent.click(toggle());

    expect(
      screen.queryByRole("button", { name: /^form\.labels\.fu / }),
    ).toBeNull();
    expect(screen.queryByText("副底")).toBeNull();
  });

  it("内訳の答えの翻数・符を押すと点数表モーダルが開く", () => {
    renderWith({ isHanCorrect: false, isFuCorrect: true });
    fireEvent.click(toggle());

    // 翻数の内訳の合計（役牌 白 1 + 混一色 3 + 三暗刻 2）
    fireEvent.click(
      screen.getByRole("button", { name: "6form.options.hanSuffix" }),
    );
    expect(openedModalTitle()).toBe("pageTitle");
  });

  it("翻数の内訳の役名を押すと役一覧モーダルが開く（役の行が無い設定でも）", () => {
    // renderWith は requireYaku を渡さないので、表に役のチップは出ない
    renderWith({ isHanCorrect: false, isFuCorrect: true });
    fireEvent.click(toggle());

    fireEvent.click(screen.getByRole("button", { name: "混一色" }));

    expect(openedModalTitle()).toBe("title");
  });

  it("符の内訳の理由は押せない（役一覧に無い）", () => {
    renderWith({ isHanCorrect: true, isFuCorrect: false });
    fireEvent.click(toggle());

    expect(screen.queryByRole("button", { name: "副底" })).toBeNull();
  });

  it("切り上げがあるときは切り上げ後の符だけを押せる（合計の符は点数表に無い）", () => {
    renderWith({ isHanCorrect: true, isFuCorrect: false });
    fireEvent.click(toggle());

    // 正解の列の「40符」も押せる（内訳を開く）ので、内訳の中だけを見る
    const panel = within(toggle().parentElement!);
    expect(
      panel.queryByRole("button", { name: "32form.options.fuSuffix" }),
    ).toBeNull();
    fireEvent.click(
      panel.getByRole("button", { name: "40form.options.fuSuffix" }),
    );
    expect(openedModalTitle()).toBe("pageTitle");
  });

  it("内訳の下の「点数表を確認」は開いたときだけ出る", () => {
    renderWith({});

    // 点数の行にも同じ導線がある
    expect(
      screen.getAllByRole("button", { name: "viewScoreTable" }),
    ).toHaveLength(1);

    fireEvent.click(toggle());

    expect(
      screen.getAllByRole("button", { name: "viewScoreTable" }),
    ).toHaveLength(2);
  });

  it("内訳は表の外に置き、翻数・符・点数の行を分断しない", () => {
    renderWith({});

    expect(toggle().closest("table")).toBeNull();
  });

  describe("正解の列の翻数・符から開く", () => {
    // 正解の列の値は答え合わせの表（先頭の表）の中にある。内訳の表の答えの値と分けて引く
    const resultTable = () => within(screen.getAllByRole("table")[0]!);
    const correctValue = (name: string) =>
      resultTable().getByRole("button", { name });

    it("正解の符を押すと、間違えたのが翻数でも符の内訳で開く", () => {
      renderWith({ isHanCorrect: false, isFuCorrect: true });

      fireEvent.click(correctValue("40form.options.fuSuffix"));

      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByText("副底")).toBeTruthy();
      expect(screen.queryByText("三暗刻")).toBeNull();
    });

    it("開いている内訳と別の値を押すと、閉じずにその内訳へ切り替える", () => {
      renderWith({});
      fireEvent.click(correctValue("40form.options.fuSuffix"));

      fireEvent.click(correctValue("4form.options.hanSuffix"));

      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByText("三暗刻")).toBeTruthy();
      expect(screen.queryByText("副底")).toBeNull();
    });

    it("出している内訳の値をもう一度押すと畳む", () => {
      renderWith({});
      fireEvent.click(correctValue("4form.options.hanSuffix"));

      fireEvent.click(correctValue("4form.options.hanSuffix"));

      expect(toggle().getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByText("result.details.total")).toBeNull();
    });

    it("内訳を持たない値は押せない", () => {
      render(
        <ResultDisplay
          question={{ ...fuQuestion, fuDetails: undefined }}
          userAnswer={userAnswer}
          result={result}
        />,
      );

      const table = resultTable();
      expect(
        table.queryByRole("button", { name: "40form.options.fuSuffix" }),
      ).toBeNull();
      expect(
        table.getByRole("button", { name: "4form.options.hanSuffix" }),
      ).toBeTruthy();
    });
  });
});

describe("ResultDisplay のスマホ幅の形", () => {
  // 符の行と符の切り上げ（合計 32符 → 40符）が出る 4 翻 40 符
  const fuQuestion = {
    ...question,
    answer: { ...question.answer, han: 4 },
    fuDetails: [
      { reason: "副底", fu: 20 },
      { reason: "門前ロン", fu: 10 },
      { reason: "カンチャン待ち", fu: 2 },
    ],
  } as unknown as ScoreQuestion;

  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: true,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderCompact(requireYaku = false) {
    return render(
      <ResultDisplay
        question={fuQuestion}
        userAnswer={userAnswer}
        result={result}
        requireYaku={requireYaku}
      />,
    );
  }

  /** 行を押せる面にしているボタン（アクセシブル名は項目名） */
  const row = (label: string) => screen.getByRole("button", { name: label });

  it("3 列の表ではなく、項目ごとの行で出す（内訳の入口も 1 つにまとめない）", () => {
    renderCompact();

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("result.details.toggle")).toBeNull();
    expect(row("form.labels.han").getAttribute("aria-expanded")).toBe("false");
    expect(row("form.labels.fu").getAttribute("aria-expanded")).toBe("false");
    expect(row("form.labels.score").getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("翻数の行を押すとその行の内訳だけを開き、もう一度押すと畳む", () => {
    renderCompact();

    fireEvent.click(row("form.labels.han"));

    expect(row("form.labels.han").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("三暗刻")).toBeTruthy();
    expect(screen.queryByText("副底")).toBeNull();

    fireEvent.click(row("form.labels.han"));

    expect(screen.queryByText("三暗刻")).toBeNull();
  });

  it("翻数と符の内訳は別々に開閉し、両方を開いて見比べられる", () => {
    renderCompact();

    fireEvent.click(row("form.labels.han"));
    fireEvent.click(row("form.labels.fu"));

    expect(screen.getByText("三暗刻")).toBeTruthy();
    expect(screen.getByText("副底")).toBeTruthy();
  });

  it("行の値と同じになる合計は出さず、符の切り上げがあるときだけ合計と切り上げ後を出す", () => {
    renderCompact();

    fireEvent.click(row("form.labels.han"));
    expect(screen.queryByText("result.details.total")).toBeNull();

    fireEvent.click(row("form.labels.fu"));
    expect(screen.getByText("result.details.total")).toBeTruthy();
    expect(screen.getByText("result.details.roundedUp")).toBeTruthy();
  });

  it("点数の行を押すと点数表の抜粋を行の下に開き、モーダルは開かない", () => {
    renderCompact();

    fireEvent.click(row("form.labels.score"));

    expect(screen.getByRole("table")).toBeTruthy();
    expect(openedModalTitle()).toBeUndefined();

    fireEvent.click(screen.getByText("viewFullScoreTable"));

    expect(openedModalTitle()).toBe("pageTitle");
  });

  it("役の行は開閉せず、押すと役一覧を開く", () => {
    renderCompact(true);

    expect(row("form.labels.yaku").getAttribute("aria-expanded")).toBeNull();
    fireEvent.click(row("form.labels.yaku"));
    expect(openedModalTitle()).toBe("title");
  });

  it("内訳を持たない行は押せない", () => {
    render(
      <ResultDisplay
        question={{ ...fuQuestion, fuDetails: undefined }}
        userAnswer={userAnswer}
        result={result}
      />,
    );

    expect(screen.queryByRole("button", { name: "form.labels.fu" })).toBeNull();
    expect(row("form.labels.han")).toBeTruthy();
  });
});
