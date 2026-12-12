import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockProfileExistsByUserId,
  mockInsert,
  mockValues,
  mockAcceptsWrite,
  mockRecordTermsAcceptance,
  mockRecordDeemedTermsAcceptance,
  tx,
} = vi.hoisted(() => {
  const insert = vi.fn();
  return {
    mockProfileExistsByUserId: vi.fn(),
    mockInsert: insert,
    mockValues: vi.fn(),
    mockAcceptsWrite: vi.fn(),
    mockRecordTermsAcceptance: vi.fn(),
    mockRecordDeemedTermsAcceptance: vi.fn(),
    /** プロフィールの挿入と同意の記録が受け取るトランザクション（同じものかを見る） */
    tx: { insert },
  };
});

vi.mock("@/lib/db", async () => ({
  ...(await import("@/test/schema-mock")),
}));
vi.mock("@/lib/db/queries", () => ({
  profileExistsByUserId: mockProfileExistsByUserId,
}));
vi.mock("./account-write-lock", async () =>
  (await import("@/test/account-write-lock-mock")).gatedAccountWrite(
    mockAcceptsWrite,
    tx,
  ),
);
vi.mock("@/lib/legal/terms-acceptance", () => ({
  recordTermsAcceptance: mockRecordTermsAcceptance,
  recordDeemedTermsAcceptance: mockRecordDeemedTermsAcceptance,
}));

import { profiles } from "@/test/schema-mock";
import { CURRENT_TERMS_VERSION } from "@/lib/legal/terms";

import {
  registerUsernameForUser,
  type TermsAgreementInput,
} from "./register-username";

const USER = "11111111-1111-4111-8111-111111111111";

/** web のフォームが現行版にチェックして送った申告 */
const WEB_AGREED: TermsAgreementInput = {
  shownVersion: CURRENT_TERMS_VERSION,
  platform: "web",
  withoutAcceptance: "refuse",
};

/** 同意の表示を持たない版のアプリの申告 */
const LEGACY_APP: TermsAgreementInput = {
  shownVersion: undefined,
  platform: "ios",
  withoutAcceptance: "deem",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockProfileExistsByUserId.mockResolvedValue(false);
  mockAcceptsWrite.mockResolvedValue(true);
  mockValues.mockResolvedValue(undefined);
  mockInsert.mockReturnValue({ values: mockValues });
  mockRecordTermsAcceptance.mockResolvedValue("recorded");
  mockRecordDeemedTermsAcceptance.mockResolvedValue(undefined);
});

describe("registerUsernameForUser の利用規約への同意", () => {
  it("表示した版が現行版なら、プロフィールに続けて explicit を記録する", async () => {
    const result = await registerUsernameForUser(
      USER,
      "alice",
      undefined,
      WEB_AGREED,
    );

    expect(result).toEqual({ success: true });
    expect(mockRecordTermsAcceptance).toHaveBeenCalledWith(
      tx,
      USER,
      CURRENT_TERMS_VERSION,
      "web",
    );
    expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
  });

  it("アプリが現行版を送ってきたときも explicit（deem は同意が無いときだけの扱い）", async () => {
    await registerUsernameForUser(USER, "alice", undefined, {
      shownVersion: CURRENT_TERMS_VERSION,
      platform: "android",
      withoutAcceptance: "deem",
    });

    expect(mockRecordTermsAcceptance).toHaveBeenCalledWith(
      tx,
      USER,
      CURRENT_TERMS_VERSION,
      "android",
    );
    expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
  });

  it("プロフィールと同意の行を同じトランザクションで、プロフィールの後に書く", async () => {
    await registerUsernameForUser(USER, "alice", undefined, WEB_AGREED);

    expect(mockInsert).toHaveBeenCalledWith(profiles);
    expect(mockRecordTermsAcceptance.mock.calls[0]?.[0]).toBe(tx);
    const [insertOrder] = mockValues.mock.invocationCallOrder;
    const [recordOrder] = mockRecordTermsAcceptance.mock.invocationCallOrder;
    expect(insertOrder).toBeLessThan(recordOrder ?? 0);
  });

  it("refuse で版が送られていなければ terms_not_accepted で断り、DB に触らない", async () => {
    const result = await registerUsernameForUser(USER, "alice", undefined, {
      ...WEB_AGREED,
      shownVersion: undefined,
    });

    expect(result).toEqual({ error: "terms_not_accepted" });
    expect(mockProfileExistsByUserId).not.toHaveBeenCalled();
    expect(mockAcceptsWrite).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
    expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
  });

  it("refuse で現行版と違う版なら terms_version_mismatch で断り、DB に触らない", async () => {
    const result = await registerUsernameForUser(USER, "alice", undefined, {
      ...WEB_AGREED,
      shownVersion: "2000-01-01",
    });

    expect(result).toEqual({ error: "terms_version_mismatch" });
    expect(mockProfileExistsByUserId).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
  });

  it("ユーザー名の誤りは同意の判定より先に返す", async () => {
    const result = await registerUsernameForUser(USER, "a", undefined, {
      ...WEB_AGREED,
      shownVersion: undefined,
    });

    expect(result).toEqual({ error: "too_short" });
  });

  it("deem で版が送られていなければ、プロフィールを作り deemed を記録する", async () => {
    const result = await registerUsernameForUser(
      USER,
      "alice",
      undefined,
      LEGACY_APP,
    );

    expect(result).toEqual({ success: true });
    expect(mockInsert).toHaveBeenCalledWith(profiles);
    expect(mockRecordDeemedTermsAcceptance).toHaveBeenCalledWith(
      tx,
      USER,
      "ios",
    );
    expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
  });

  it("deem で現行版と違う版なら、断らずに deemed を記録する（explicit にしない）", async () => {
    const result = await registerUsernameForUser(USER, "alice", undefined, {
      shownVersion: "2000-01-01",
      platform: null,
      withoutAcceptance: "deem",
    });

    expect(result).toEqual({ success: true });
    expect(mockRecordDeemedTermsAcceptance).toHaveBeenCalledWith(
      tx,
      USER,
      null,
    );
    expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
  });

  it("ユーザー名が競合して挿入に失敗したら、同意の行は書かない", async () => {
    mockValues.mockRejectedValue(
      Object.assign(new Error("pg error 23505"), { code: "23505" }),
    );

    const result = await registerUsernameForUser(
      USER,
      "alice",
      undefined,
      WEB_AGREED,
    );

    expect(result).toEqual({ error: "username_taken" });
    expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
  });

  it("退会を受け付けた後なら、プロフィールも同意の行も書かない", async () => {
    mockAcceptsWrite.mockResolvedValue(false);

    const result = await registerUsernameForUser(
      USER,
      "alice",
      undefined,
      LEGACY_APP,
    );

    expect(result).toEqual({ error: "unauthorized" });
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
  });

  it("書き込みの途中で版の照合に落ちたら、例外でトランザクションごと巻き戻す", async () => {
    mockRecordTermsAcceptance.mockResolvedValue("versionMismatch");

    await expect(
      registerUsernameForUser(USER, "alice", undefined, WEB_AGREED),
    ).rejects.toThrow();
  });
});
