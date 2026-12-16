import { beforeEach, describe, expect, it, vi } from "vitest";

import { _resetStore } from "@/lib/rate-limit-ip";

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  discardable: [] as string[],
  deleteUser: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/log-error", async () => await import("@/test/log-error-mock"));
vi.mock("@/lib/db/advisory-lock", () => ({
  lockByKey: async (_tx: unknown, namespace: string, key: string) => {
    mocks.calls.push(`lock:${namespace}:${key}`);
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        execute: async () => {
          mocks.calls.push("find");
          return mocks.discardable.map((id) => ({ id }));
        },
      }),
  },
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { deleteUser: mocks.deleteUser } },
  }),
}));

import { registerEmailAccount } from "./email-sign-up";

const supabase = { auth: { signUp: mocks.signUp } } as never;
const INPUT = {
  email: " Someone@Example.com ",
  password: "pass1234",
  emailRedirectTo: "https://example.test/auth/callback",
};

beforeEach(() => {
  _resetStore();
  mocks.calls.length = 0;
  mocks.discardable = [];
  mocks.deleteUser.mockReset().mockImplementation(async (id: string) => {
    mocks.calls.push(`delete:${id}`);
    return { error: null };
  });
  mocks.signUp.mockReset().mockImplementation(async () => {
    mocks.calls.push("signUp");
    return { data: { user: { id: "new-user" } }, error: null };
  });
});

describe("registerEmailAccount", () => {
  it("アドレスのロックを取り、捨ててよい登録を消してから signUp する", async () => {
    mocks.discardable = ["old-1", "old-2"];

    const result = await registerEmailAccount(supabase, INPUT);

    expect(result).toEqual({ ok: true, userId: "new-user" });
    expect(mocks.calls).toEqual([
      "lock:email-sign-up:someone@example.com",
      "find",
      "delete:old-1",
      "delete:old-2",
      "signUp",
    ]);
  });

  it("捨てる登録が無ければ削除を呼ばない", async () => {
    await registerEmailAccount(supabase, INPUT);

    expect(mocks.deleteUser).not.toHaveBeenCalled();
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
  });

  it("削除に失敗したら signUp を呼ばずに失敗を返す", async () => {
    mocks.discardable = ["old-1", "old-2"];
    mocks.deleteUser.mockResolvedValueOnce({ error: new Error("boom") });

    const result = await registerEmailAccount(supabase, INPUT);

    expect(result).toEqual({ ok: false, error: "signUpFailed" });
    expect(mocks.deleteUser).toHaveBeenCalledTimes(1);
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("削除が例外を投げても signUp を呼ばずに失敗を返す", async () => {
    mocks.discardable = ["old-1"];
    mocks.deleteUser.mockRejectedValueOnce(new Error("network"));

    const result = await registerEmailAccount(supabase, INPUT);

    expect(result).toEqual({ ok: false, error: "signUpFailed" });
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("アプリからの登録は、確認メールが読む登録元をメタデータに入れる", async () => {
    await registerEmailAccount(supabase, { ...INPUT, client: "mobile" });

    expect(mocks.signUp).toHaveBeenCalledWith({
      email: INPUT.email,
      password: INPUT.password,
      options: {
        emailRedirectTo: INPUT.emailRedirectTo,
        data: { sign_up_client: "mobile" },
      },
    });
  });

  it("web からの登録はメタデータを付けない", async () => {
    await registerEmailAccount(supabase, INPUT);

    expect(mocks.signUp).toHaveBeenCalledWith({
      email: INPUT.email,
      password: INPUT.password,
      options: { emailRedirectTo: INPUT.emailRedirectTo },
    });
  });

  it("認証サーバーが弱いパスワードと答えたら password:weak", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "weak_password" },
    });

    expect(await registerEmailAccount(supabase, INPUT)).toEqual({
      ok: false,
      error: "password:weak",
    });
  });

  it("それ以外の失敗（登録済みのアドレス等）は signUpFailed", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "user_already_exists", status: 422 },
    });

    expect(await registerEmailAccount(supabase, INPUT)).toEqual({
      ok: false,
      error: "signUpFailed",
    });
  });

  it("認証サーバーが答えられなかったら serviceUnavailable", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 503 },
    });

    expect(await registerEmailAccount(supabase, INPUT)).toEqual({
      ok: false,
      error: "serviceUnavailable",
    });
  });

  it("認証サーバーの送信頻度制限は rateLimited", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 429, code: "over_email_send_rate_limit" },
    });

    expect(await registerEmailAccount(supabase, INPUT)).toEqual({
      ok: false,
      error: "rateLimited",
    });
  });

  it("同じアドレスの 6 回目は、アドレスについて何も読まずに rateLimited を返す", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await registerEmailAccount(supabase, INPUT)).ok).toBe(true);
    }
    mocks.calls.length = 0;

    // 大文字小文字・前後の空白が違っても同じアドレスとして数える
    const result = await registerEmailAccount(supabase, {
      ...INPUT,
      email: "someone@example.com",
    });

    expect(result).toEqual({ ok: false, error: "rateLimited" });
    expect(mocks.calls).toEqual([]);
  });

  it("別のアドレスの枠は食い合わない", async () => {
    for (let i = 0; i < 5; i++) await registerEmailAccount(supabase, INPUT);

    const result = await registerEmailAccount(supabase, {
      ...INPUT,
      email: "other@example.com",
    });

    expect(result.ok).toBe(true);
  });
});
