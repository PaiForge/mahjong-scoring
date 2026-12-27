import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/app-site-url", () => ({ SITE_URL: "https://example.test" }));

import {
  confirmSignUpCode,
  forgetPendingSignUp,
  pendingSignUpFor,
  rememberPendingSignUp,
  requestEmailSignUp,
} from "./email-sign-up";
import { jsonResponse } from "../test/api-client-mock";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  forgetPendingSignUp();
});

describe("requestEmailSignUp", () => {
  const INPUT = { email: "a@example.com", password: "pass1234" };

  it("アプリ向けの登録 API に JSON で送り、成功なら undefined", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true }));

    expect(await requestEmailSignUp(INPUT)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.test/api/mobile/v1/sign-up",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(INPUT),
      }),
    );
  });

  it("登録 API 固有の理由と回数の上限を読む", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(422, { error: "password:weak" }),
    );
    expect(await requestEmailSignUp(INPUT)).toBe("password:weak");

    fetchMock.mockResolvedValueOnce(
      jsonResponse(422, { error: "signUpFailed" }),
    );
    expect(await requestEmailSignUp(INPUT)).toBe("signUpFailed");

    fetchMock.mockResolvedValueOnce(
      jsonResponse(429, { error: "rateLimited" }),
    );
    expect(await requestEmailSignUp(INPUT)).toBe("rateLimited");
  });

  it("知らない応答は unknown、通信の失敗は network", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(500, { error: "serverError" }),
    );
    expect(await requestEmailSignUp(INPUT)).toBe("unknown");

    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    expect(await requestEmailSignUp(INPUT)).toBe("network");
  });
});

describe("確認待ちの登録の記憶", () => {
  it("同じアドレス（大文字小文字・前後の空白を問わない）にだけ返す", () => {
    rememberPendingSignUp({ email: " A@Example.com ", password: "p1" });

    expect(pendingSignUpFor("a@example.com")).toEqual({
      email: "A@Example.com",
      password: "p1",
    });
    expect(pendingSignUpFor("b@example.com")).toBeUndefined();
  });

  it("覚え直すと前の登録は捨て、忘れると何も返さない", () => {
    rememberPendingSignUp({ email: "a@example.com", password: "p1" });
    rememberPendingSignUp({ email: "a@example.com", password: "p2" });
    expect(pendingSignUpFor("a@example.com")?.password).toBe("p2");

    forgetPendingSignUp();
    expect(pendingSignUpFor("a@example.com")).toBeUndefined();
  });
});

describe("confirmSignUpCode", () => {
  const INPUT = { email: "a@example.com", token: "123456", password: "p1" };

  function auth(
    verify: { error: unknown },
    ...updates: ({ error: unknown } | Error)[]
  ) {
    const updateUser = vi.fn();
    for (const update of updates) {
      if (update instanceof Error) updateUser.mockRejectedValueOnce(update);
      else updateUser.mockResolvedValueOnce(update);
    }
    return {
      verifyOtp: vi.fn().mockResolvedValue({ data: {}, ...verify }),
      updateUser,
    };
  }

  it("コードを email の種類で確かめ、通ったら入力したパスワードを設定し直す", async () => {
    const a = auth({ error: null }, { error: null });

    expect(await confirmSignUpCode(a as never, INPUT)).toEqual({
      ok: true,
      passwordSet: true,
    });
    expect(a.verifyOtp).toHaveBeenCalledWith({
      email: "a@example.com",
      token: "123456",
      type: "email",
    });
    expect(a.updateUser).toHaveBeenCalledWith({ password: "p1" });
  });

  it("same_password は設定できたとみなす", async () => {
    const a = auth({ error: null }, { error: { code: "same_password" } });

    expect(await confirmSignUpCode(a as never, INPUT)).toEqual({
      ok: true,
      passwordSet: true,
    });
  });

  it("確認に失敗したらパスワードの設定を呼ばず、理由を返す", async () => {
    const a = auth({ error: { code: "otp_expired", status: 403 } });

    expect(await confirmSignUpCode(a as never, INPUT)).toEqual({
      ok: false,
      code: "otp_expired",
      status: 403,
    });
    expect(a.updateUser).not.toHaveBeenCalled();
  });

  it("設定の失敗は 1 度やり直し、通ればそれでよい", async () => {
    const a = auth(
      { error: null },
      { error: { code: "unexpected_failure" } },
      { error: null },
    );

    expect(await confirmSignUpCode(a as never, INPUT)).toEqual({
      ok: true,
      passwordSet: true,
    });
    expect(a.updateUser).toHaveBeenCalledTimes(2);
  });

  it("やり直しても設定できなければ、確認は済んだまま passwordSet: false", async () => {
    const a = auth({ error: null }, new Error("offline"), {
      error: { code: "unexpected_failure" },
    });

    expect(await confirmSignUpCode(a as never, INPUT)).toEqual({
      ok: true,
      passwordSet: false,
    });
    expect(a.updateUser).toHaveBeenCalledTimes(2);
  });
});
