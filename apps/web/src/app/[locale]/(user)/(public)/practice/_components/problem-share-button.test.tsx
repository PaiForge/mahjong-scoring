import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocaleIntlProvider, render } from "@/test/intl-render";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";
import { eligibleAgariPayload } from "@/lib/daily-problem/test-payloads";
import {
  ARCHIVE_SCHEMA_VERSION,
  type PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import { relatedPracticeHref } from "@mahjong-scoring/features/practice/related-practice";

vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("react-hot-toast", () => ({ toast: { error: toastError } }));

const { ProblemShareButton } = await import("./problem-share-button");

const PUBLIC_ID = "0123456789abcdef";
const ORIGIN = window.location.origin;
const SHORT_URL = `${ORIGIN}/problems/${PUBLIC_ID}`;
const PROBLEM: PracticeProblemArchiveRequest = {
  kind: "agari-score",
  schemaVersion: ARCHIVE_SCHEMA_VERSION,
  payload: eligibleAgariPayload(),
};

const mockFetch = vi.fn<typeof fetch>();
const writeText = vi.fn<(text: string) => Promise<void>>();

/** jsdom に無いブラウザの API を置く（undefined なら無い環境） */
function stubNavigator(name: "clipboard" | "share", value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true });
}

async function press(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

const linkField = () => screen.getByRole<HTMLInputElement>("textbox");

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockImplementation(async () => Response.json({ id: PUBLIC_ID }));
  vi.stubGlobal("fetch", mockFetch);
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  stubNavigator("clipboard", { writeText });
  stubNavigator("share", undefined);
  toastError.mockReset();
  mockUseAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  mockUseAuth.mockReset();
});

describe("ProblemShareButton", () => {
  it("押すまで発行せず、押すと短い URL を発行してシートに出す", async () => {
    render(<ProblemShareButton problem={() => PROBLEM} />);
    expect(mockFetch).not.toHaveBeenCalled();

    await press("共有");

    expect(mockFetch).toHaveBeenCalledOnce();
    const [path, init] = mockFetch.mock.calls[0];
    expect(path).toBe("/api/problems");
    expect(JSON.parse(String(init?.body))).toEqual(PROBLEM);
    expect(linkField().value).toBe(SHORT_URL);
  });

  it("SNS のリンクは新しいタブで開き、共有する URL を渡す", async () => {
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");

    const links = within(screen.getByRole("dialog")).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Xで共有",
      "LINEで共有",
      "Facebookで共有",
    ]);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect([
        ...new URL(link.getAttribute("href") ?? "").searchParams.values(),
      ]).toContain(SHORT_URL);
    }
  });

  it("URL の用意ができるまで、コピーも共有先も押せない", async () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");

    expect(linkField().value).toBe("");
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "コピー" })
        .disabled,
    ).toBe(true);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("コピーすると、ボタンの文言で知らせる", async () => {
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");
    await press("コピー");

    expect(writeText).toHaveBeenCalledWith(SHORT_URL);
    expect(
      screen.getByRole("button", { name: "コピーしました" }),
    ).toBeDefined();
  });

  it("コピーできなければ、リンクを選択して手でのコピーを促す", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");
    await press("コピー");

    expect(toastError).toHaveBeenCalledOnce();
    expect(linkField().selectionEnd).toBe(SHORT_URL.length);
    expect(screen.getByRole("button", { name: "コピー" })).toBeDefined();
  });

  it("ブラウザの共有がある環境だけ「その他」を出し、URL を渡す", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("", "AbortError"));
    stubNavigator("share", share);
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");
    await press("ほかのアプリで共有");

    expect(share).toHaveBeenCalledWith({ url: SHORT_URL });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("開き直しても発行し直さない", async () => {
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");
    await press("閉じる");
    expect(screen.queryByRole("dialog")).toBeNull();
    await press("共有");

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(linkField().value).toBe(SHORT_URL);
  });

  it("未ログインでは発行を試みず、盤面を載せた URL を配る", async () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: false });
    render(<ProblemShareButton problem={() => PROBLEM} />);
    await press("共有");

    expect(mockFetch).not.toHaveBeenCalled();
    expect(linkField().value).toBe(`${ORIGIN}${relatedPracticeHref(PROBLEM)}`);
  });

  it("問題ページでは未ログインでも、通信せずにそのページの URL を配る", async () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: false });
    render(<ProblemShareButton problem={() => PROBLEM} publicId={PUBLIC_ID} />);
    await press("共有");

    expect(mockFetch).not.toHaveBeenCalled();
    expect(linkField().value).toBe(SHORT_URL);
  });

  it("英語のページでは英語の URL を配る", async () => {
    render(
      <LocaleIntlProvider locale="en">
        <ProblemShareButton problem={() => PROBLEM} />
      </LocaleIntlProvider>,
    );
    await press("Share");

    expect(linkField().value).toBe(`${ORIGIN}/en/problems/${PUBLIC_ID}`);
  });
});
