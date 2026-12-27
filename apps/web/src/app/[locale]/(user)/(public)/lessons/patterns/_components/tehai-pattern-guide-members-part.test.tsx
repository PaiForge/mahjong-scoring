import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuth as mockUseAuth } from "@/test/auth-context-mock";

import {
  TehaiPatternGuideMembersDigest,
  TehaiPatternGuideMembersPart,
} from "./tehai-pattern-guide-members-part";

const { mockRender } = vi.hoisted(() => ({ mockRender: vi.fn() }));

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
vi.mock("../_actions/render-tehai-pattern-guide-members-part", () => ({
  renderTehaiPatternGuideMembersPart: mockRender,
}));

function renderPart() {
  return render(
    <TehaiPatternGuideMembersPart
      patternKey="pinfu-kuzure"
      preview={<p>続きの姿</p>}
      labels={{
        title: "続き",
        description: "説明",
        cta: "登録",
        signIn: "ログイン",
        loadFailed: "失敗",
        retry: "再試行",
      }}
      signUpTarget={{ href: "/sign-up", crossLocale: false }}
      signInTarget={{ href: "/sign-in?redirect=%2Fx", crossLocale: false }}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false });
});

describe("TehaiPatternGuideMembersPart", () => {
  it("未ログインには登録とログインの案内を出し、本文を取りに行かない", () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: false });
    renderPart();
    expect(
      screen.getByRole("link", { name: "登録" }).getAttribute("href"),
    ).toBe("/sign-up");
    expect(
      screen.getByRole("link", { name: "ログイン" }).getAttribute("href"),
    ).toBe("/sign-in?redirect=%2Fx");
    expect(mockRender).not.toHaveBeenCalled();
    // 続きの姿は見せるが、操作と読み上げからは外す
    expect(screen.getByText("続きの姿").closest("[inert]")).not.toBeNull();
  });

  it("ログインの確定前は案内を出さない", () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: true });
    renderPart();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("続きの姿")).toBeDefined();
  });

  it("会員には取った本文を出す", async () => {
    mockRender.mockResolvedValue("本文");
    renderPart();
    expect(await screen.findByText("本文")).toBeDefined();
    expect(screen.queryByText("続きの姿")).toBeNull();
    expect(mockRender).toHaveBeenCalledWith("pinfu-kuzure", "page");
  });

  it("会員なのに本文が返らなければ、登録を勧めずに取り直せる", async () => {
    mockRender.mockResolvedValueOnce(undefined).mockResolvedValueOnce("本文");
    renderPart();
    fireEvent.click(await screen.findByRole("button", { name: "再試行" }));
    expect(screen.queryByRole("link", { name: "登録" })).toBeNull();
    expect(await screen.findByText("本文")).toBeDefined();
  });
});

describe("TehaiPatternGuideMembersDigest", () => {
  it("未ログインには何も出さない", () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: false });
    const { container } = render(
      <TehaiPatternGuideMembersDigest patternKey="pinfu-kuzure" />,
    );
    expect(container.innerHTML).toBe("");
  });
});
