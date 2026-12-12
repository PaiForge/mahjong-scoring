/**
 * ユーザー名登録フォームのテスト（利用規約への同意）
 *
 * @description
 * - 同意のチェックを入れるまで登録ボタンを押せない
 * - 送信では props で受け取った規約の版を Server Action へ渡す
 * - 版の食い違い（`terms_version_mismatch`）ではチェックを外し、ページを読み直し、
 *   入力を残したまま理由を出す
 * - 規約のリンクは新しいタブで開く（フォームの入力を失わせない）
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { render } from "@/test/intl-render";
import { messages } from "@mahjong-scoring/messages/ja";

const { mockRegisterUsername, mockPush, mockRefresh } = vi.hoisted(() => ({
  mockRegisterUsername: vi.fn(),
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));
vi.mock("../../_actions/register-username", () => ({
  registerUsername: mockRegisterUsername,
}));
vi.mock("@/app/_components/_lib/toast-on-arrival", () => ({
  toastOnArrival: vi.fn(),
}));

import { UsernameForm } from "../username-form";

const t = messages.setupUsername;
const SHOWN_VERSION = "2026-12-12";

function renderForm(crossLocale = false) {
  return render(
    <UsernameForm
      termsVersion={SHOWN_VERSION}
      termsLink={{ href: "/terms", crossLocale }}
      japaneseOnlyLabel="日本語のみ"
    />,
  );
}

function typeUsername(value: string) {
  fireEvent.change(screen.getByLabelText(new RegExp(t.usernameLabel)), {
    target: { value },
  });
}

function termsCheckbox(): HTMLInputElement {
  // テストコードでの型アサーションは規約上許容されている
  return screen.getByRole("checkbox") as HTMLInputElement;
}

function submitButton(): HTMLButtonElement {
  // テストコードでの型アサーションは規約上許容されている
  return screen.getByRole("button", { name: t.submit }) as HTMLButtonElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRegisterUsername.mockResolvedValue({ success: true });
});

describe("UsernameForm の利用規約への同意", () => {
  it("同意のチェックを入れるまで登録ボタンを押せない", () => {
    renderForm();
    typeUsername("alice");

    expect(submitButton().disabled).toBe(true);

    fireEvent.click(termsCheckbox());

    expect(submitButton().disabled).toBe(false);
  });

  it("チェックを入れずに送信しても Server Action を呼ばない", async () => {
    renderForm();
    typeUsername("alice");

    await act(async () => {
      fireEvent.submit(submitButton().closest("form") ?? document.body);
    });

    expect(mockRegisterUsername).not.toHaveBeenCalled();
    expect(screen.getByText(t.validation.termsNotAccepted)).toBeTruthy();
  });

  it("送信では表示している規約の版を渡す", async () => {
    renderForm();
    typeUsername("alice");
    fireEvent.click(termsCheckbox());

    await act(async () => {
      fireEvent.click(submitButton());
    });

    expect(mockRegisterUsername).toHaveBeenCalledWith(
      "alice",
      undefined,
      SHOWN_VERSION,
    );
  });

  it("版が食い違えばチェックを外し、読み直して、入力を残したまま理由を出す", async () => {
    mockRegisterUsername.mockResolvedValue({
      error: "terms_version_mismatch",
    });
    renderForm();
    typeUsername("alice");
    fireEvent.click(termsCheckbox());

    await act(async () => {
      fireEvent.click(submitButton());
    });

    expect(termsCheckbox().checked).toBe(false);
    expect(mockRefresh).toHaveBeenCalled();
    expect(screen.getByText(t.validation.termsVersionMismatch)).toBeTruthy();
    expect(screen.getByDisplayValue("alice")).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("規約のリンクは新しいタブで開く", () => {
    renderForm();

    const link = screen.getByRole("link", { name: /利用規約/ });

    expect(link.getAttribute("href")).toBe("/terms");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("言語をまたぐリンクには「日本語のみ」の印を添える", () => {
    renderForm(true);

    const link = screen.getByRole("link", { name: /利用規約/ });

    expect(link.textContent).toContain("日本語のみ");
    expect(link.getAttribute("target")).toBe("_blank");
  });
});
