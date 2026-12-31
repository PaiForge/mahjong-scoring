/**
 * 問題ページのテスト
 *
 * 索引の可否（canonical・hreflang・robots）、開けない ID の扱い、盤面の下に描く
 * 条件とリンクを、本物の辞書と公開状態の表で確かめる。盤面そのものは差し替える
 * （固定の問題の動きは盤面のテストが持つ）。
 */
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { createTranslator } from "use-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  agariRequest,
  ankanRiichiAgariQuestion,
  meldedAgariQuestion,
  riichiTenpaiQuestion,
  sanmaAgariQuestion,
  tenpaiRequest,
} from "@mahjong-scoring/core/problem/archive/test-fixtures";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { problemSummaryOf } from "@mahjong-scoring/features/practice/problem-summary";
import { messages as enMessages } from "@mahjong-scoring/messages/en";
import { messages as jaMessages } from "@mahjong-scoring/messages/ja";

const { findProblemByPublicId } = vi.hoisted(() => ({
  findProblemByPublicId: vi.fn(),
}));

/** リクエストの言語（本物では `prepareRouteLocale` が確定させる値） */
const intl = vi.hoisted(() => ({ requestLocale: "ja" as "ja" | "en" }));

vi.mock("@/lib/practice-problems/permalink", () => ({ findProblemByPublicId }));
vi.mock("next-intl/server", () => ({
  setRequestLocale: (locale: SupportedLocale) => {
    intl.requestLocale = locale;
  },
  // 名前空間は実行時の文字列で受けるため、型は 1 つの名前空間に寄せる
  getTranslations: (namespace: string) =>
    Promise.resolve(
      createTranslator({
        locale: intl.requestLocale,
        messages: intl.requestLocale === "en" ? enMessages : jaMessages,
        namespace: namespace as "problem",
      }),
    ),
}));
vi.mock("next/navigation", async () => ({
  ...(await import("@/test/navigation-mock")),
  notFound: () => {
    throw new Error("notFound");
  },
}));
vi.mock("next/link", async () => await import("@/test/next-link-mock"));
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/agari-score/_components/agari-score-board",
  () => ({
    AgariScoreBoard: ({ pinnedProblem }: { pinnedProblem: unknown }) => (
      <div data-testid="agari-board">{JSON.stringify(pinnedProblem)}</div>
    ),
  }),
);
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/tenpai-score/_components/tenpai-score-board",
  () => ({
    TenpaiScoreBoard: ({ pinnedProblem }: { pinnedProblem: unknown }) => (
      <div data-testid="tenpai-board">{JSON.stringify(pinnedProblem)}</div>
    ),
  }),
);

const {
  default: ProblemPage,
  generateMetadata,
  generateStaticParams,
} = await import("./page");
const { ProblemConditions } = await import("./_components/problem-conditions");

const ID = "0123456789abcdef";
const PATH = `/problems/${ID}`;

function pageProps(locale: SupportedLocale, id = ID) {
  return {
    params: Promise.resolve({ locale, id }),
    searchParams: Promise.resolve({}),
  };
}

beforeEach(() => {
  findProblemByPublicId.mockReset();
  intl.requestLocale = "ja";
});

describe("問題ページの metadata", () => {
  it("本日の問題として出した問題は、日本語で canonical と hreflang を持ち noindex にしない", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: agariRequest(meldedAgariQuestion()),
      dailyDay: "2026-11-17",
    });
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.alternates?.canonical).toBe(PATH);
    expect(metadata.alternates?.languages).toEqual({
      ja: PATH,
      "x-default": PATH,
    });
    expect(metadata.robots).toBeUndefined();
    expect(metadata.title).toContain("東場・南家・ツモ 六萬");
  });

  it("出していない（または非公開にした）問題は noindex, follow で、canonical も hreflang も持たない", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: agariRequest(meldedAgariQuestion()),
      dailyDay: undefined,
    });
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates).toBeUndefined();
  });

  it("英語は本日の問題として出した問題でも noindex, follow で、canonical も hreflang も持たない", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: agariRequest(meldedAgariQuestion()),
      dailyDay: "2026-11-17",
    });
    const metadata = await generateMetadata(pageProps("en"));

    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.title).toContain("East round, South seat, tsumo on 6 man");
  });

  it("聴牌形の title と description は待ち・役を言わず、リーチは有無だけを書く", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: tenpaiRequest(riichiTenpaiQuestion()),
      dailyDay: undefined,
    });
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.title).toMatch(/^聴牌形の点数計算の問題：.+・リーチ - /);
    expect(metadata.description).toContain("どの牌で和了すると何点でしょう。");
    expect(metadata.description).not.toMatch(/待ち|裏ドラ|翻|符/);
  });

  it("三麻の問題は title と description が三麻であることと抜いた北の枚数を言い、四麻と同じ条件で索引させる", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: agariRequest(sanmaAgariQuestion()),
      dailyDay: "2027-01-10",
    });
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.title).toMatch(/^三麻の点数計算の問題：東場・南家・ツモ /);
    expect(metadata.description).toMatch(/^三麻、東場・南家、/);
    expect(metadata.description).toContain("、抜いた北は2枚。");
    expect(metadata.description).not.toMatch(/翻|符|天鳳|雀魂/);
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe(PATH);
  });

  it("四麻の問題の title と description は形式に触れない", async () => {
    findProblemByPublicId.mockResolvedValue({
      request: agariRequest(meldedAgariQuestion()),
      dailyDay: undefined,
    });
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.title).toMatch(/^点数計算の問題：/);
    expect(metadata.description).not.toMatch(/三麻|四麻|北は/);
  });

  it("見つからない問題は「見つかりません」の title だけを返す", async () => {
    findProblemByPublicId.mockResolvedValue(undefined);
    const metadata = await generateMetadata(pageProps("ja"));

    expect(metadata.title).toContain("ページが見つかりません");
    expect(metadata.description).toBeUndefined();
    expect(metadata.alternates).toBeUndefined();
  });
});

describe("問題ページ", () => {
  it("ビルド時には 1 件も生成しない（要求時に生成して 404 を返せる静的ルートにする）", () => {
    expect(generateStaticParams()).toEqual([]);
  });

  it("行の無い ID は notFound() にする", async () => {
    findProblemByPublicId.mockResolvedValue(undefined);
    await expect(ProblemPage(pageProps("ja"))).rejects.toThrow("notFound");
  });

  it("形の違う ID は DB を読まずに notFound() にする", async () => {
    await expect(ProblemPage(pageProps("ja", "abc"))).rejects.toThrow(
      "notFound",
    );
    expect(findProblemByPublicId).not.toHaveBeenCalled();
  });

  it("DB の読み取りの失敗は 404 にせず投げる", async () => {
    findProblemByPublicId.mockRejectedValue(new Error("db down"));
    await expect(ProblemPage(pageProps("ja"))).rejects.toThrow("db down");
  });

  it.each([
    ["agari-board", agariRequest(meldedAgariQuestion())],
    ["tenpai-board", tenpaiRequest(riichiTenpaiQuestion())],
  ])(
    "種別の盤面（%s）へ、盤面の JSON と公開 ID を含む目印を渡す",
    async (testId, request) => {
      findProblemByPublicId.mockResolvedValue({ request, dailyDay: undefined });
      const page: ReactElement<{ children: ReactElement[] }> =
        await ProblemPage(pageProps("ja"));
      // 条件の節は非同期のサーバーコンポーネントなので、ここでは盤面だけを描く
      render(page.props.children[0]);

      expect(JSON.parse(screen.getByTestId(testId).textContent ?? "")).toEqual({
        problem: JSON.stringify(request),
        key: `problem:${ID}`,
        publicId: ID,
      });
    },
  );
});

describe("この問題の条件", () => {
  /** 見出し（dt）→ 値（dd）の組にする */
  function rows(container: HTMLElement): Record<string, string> {
    return Object.fromEntries(
      [...container.querySelectorAll("dt")].map((dt) => [
        dt.textContent ?? "",
        dt.nextElementSibling?.textContent ?? "",
      ]),
    );
  }

  it("和了形は和了り方・副露を含む条件を文字で並べる", async () => {
    const { container } = render(
      await ProblemConditions({
        summary: problemSummaryOf(agariRequest(meldedAgariQuestion())),
        locale: "ja",
      }),
    );
    expect(rows(container)).toMatchObject({
      種別: "和了形の点数計算",
      場風: "東",
      自風: "南",
      和了: "ツモ（六萬）",
      リーチ: "なし",
      手牌: "六萬 六萬",
      副露: expect.stringContaining("チー（二萬 三萬 四萬） ポン（"),
    });
  });

  it("三麻の問題だけが、対局の形式と抜いた北の枚数の行を持つ", async () => {
    const sanma = render(
      await ProblemConditions({
        summary: problemSummaryOf(agariRequest(sanmaAgariQuestion())),
        locale: "ja",
      }),
    );
    expect(rows(sanma.container)).toMatchObject({
      対局の形式: "三麻",
      抜いた北: "2枚",
    });
    const yonma = render(
      await ProblemConditions({
        summary: problemSummaryOf(agariRequest(meldedAgariQuestion())),
        locale: "ja",
      }),
    );
    expect(Object.keys(rows(yonma.container))).not.toContain("対局の形式");
    expect(Object.keys(rows(yonma.container))).not.toContain("抜いた北");
  });

  it("聴牌形は和了の行を出さない（待ちが問いなので）", async () => {
    const { container } = render(
      await ProblemConditions({
        summary: problemSummaryOf(tenpaiRequest(riichiTenpaiQuestion())),
        locale: "ja",
      }),
    );
    expect(Object.keys(rows(container))).not.toContain("和了");
    expect(rows(container)).toMatchObject({ リーチ: "あり" });
  });

  it("裏ドラ表示牌の行を出さない", async () => {
    const { container } = render(
      await ProblemConditions({
        summary: problemSummaryOf(agariRequest(ankanRiichiAgariQuestion())),
        locale: "ja",
      }),
    );
    expect(container.textContent).not.toContain("裏ドラ");
  });

  it.each([
    [
      "ja",
      agariRequest(meldedAgariQuestion()),
      ["/practice/agari-score", "/reference/score-table"],
    ],
    [
      "ja",
      tenpaiRequest(riichiTenpaiQuestion()),
      ["/practice/tenpai-score", "/reference/score-table"],
    ],
    [
      "en",
      agariRequest(meldedAgariQuestion()),
      ["/en/practice/agari-score", "/en/reference/score-table"],
    ],
  ] as const)(
    "関連ページは種別の練習の説明と点数表を、ページの言語で指す（%s）",
    async (locale, request, hrefs) => {
      intl.requestLocale = locale;
      render(
        await ProblemConditions({ summary: problemSummaryOf(request), locale }),
      );
      expect(
        screen.getAllByRole("link").map((link) => link.getAttribute("href")),
      ).toEqual(hrefs);
    },
  );
});
