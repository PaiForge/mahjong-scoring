import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const {
  mockProfileExistsByUserId,
  mockInsert,
  mockValues,
  mockLockAccountForWrite,
  mockRecordTermsAcceptance,
  mockRecordDeemedTermsAcceptance,
} = vi.hoisted(() => ({
  mockProfileExistsByUserId: vi.fn(),
  mockInsert: vi.fn(),
  mockValues: vi.fn(),
  mockLockAccountForWrite: vi.fn(),
  mockRecordTermsAcceptance: vi.fn(),
  mockRecordDeemedTermsAcceptance: vi.fn(),
}));

vi.mock("@/lib/rate-limit-ip", async () => await import("@/test/auth-mocks"));

vi.mock("@/lib/auth", async () => await import("@/test/auth-mocks"));

vi.mock("@/lib/db/queries", () => ({
  profileExistsByUserId: mockProfileExistsByUserId,
}));

vi.mock("@/lib/db", async () => ({
  db: {
    transaction: (run: (tx: unknown) => Promise<unknown>) =>
      run({ insert: mockInsert }),
  },
  ...(await import("@/test/schema-mock")),
}));

vi.mock("@/lib/users/account-write-lock", async () =>
  (await import("@/test/account-write-lock-mock")).gatedAccountWrite(
    mockLockAccountForWrite,
    { insert: mockInsert },
  ),
);

// 同意の行の中身は terms-acceptance のテストが、取り方の判定は本体のテストが見る。
// ここでは Server Action が web の申告（refuse・web）で本体を呼ぶ配線を見る
vi.mock("@/lib/legal/terms-acceptance", () => ({
  recordTermsAcceptance: mockRecordTermsAcceptance,
  recordDeemedTermsAcceptance: mockRecordDeemedTermsAcceptance,
}));

// validateUsername / extractPgErrorCode は純粋関数なので実物を使い、
// 配線（どのエラーコードがそのまま返るか）まで含めて検証する。
import { profiles } from "@/test/schema-mock";
import {
  AUTHENTICATED_USER as USER,
  mockAuthenticateAndCheckBan,
  mockEnforceIpRateLimit,
  setupAuthorized,
} from "@/test/auth-mocks";

import { CURRENT_TERMS_VERSION } from "@/lib/legal/terms";
import { PROFILE_LIMITS } from "@mahjong-scoring/features/profile/validation";

import { registerUsername } from "../register-username";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** 認証もレートリミットも通過し、まだプロフィールが無い状態にする */
function authorized() {
  setupAuthorized();
  mockProfileExistsByUserId.mockResolvedValue(false);
}

/** Drizzle の `db.insert(profiles).values({...})` を模す */
function setupInsertChain() {
  mockValues.mockResolvedValue(undefined);
  mockInsert.mockReturnValue({ values: mockValues });
}

/** フォームが表示し、利用者がチェックした現行版 */
const TERMS = CURRENT_TERMS_VERSION;

/** postgres の SQLSTATE 付きエラーを作る */
function pgError(code: string): Error {
  return Object.assign(new Error(`pg error ${code}`), { code });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("registerUsername", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupInsertChain();
    mockLockAccountForWrite.mockResolvedValue(true);
    mockRecordTermsAcceptance.mockResolvedValue("recorded");
  });

  describe("rate limit", () => {
    it('returns { error: "rateLimited" } when the IP rate limit is exceeded', async () => {
      mockEnforceIpRateLimit.mockResolvedValue({ error: "rateLimited" });

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "rateLimited" });
    });

    it("does not read auth or DB when rate limited", async () => {
      mockEnforceIpRateLimit.mockResolvedValue({ error: "rateLimited" });

      await registerUsername("alice", undefined, TERMS);

      expect(mockAuthenticateAndCheckBan).not.toHaveBeenCalled();
      expect(mockProfileExistsByUserId).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("uses the username rate limit key", async () => {
      authorized();

      await registerUsername("alice", undefined, TERMS);

      expect(mockEnforceIpRateLimit).toHaveBeenCalledWith("username");
    });
  });

  describe("banned user", () => {
    it('returns { error: "banned" } and performs no write', async () => {
      mockEnforceIpRateLimit.mockResolvedValue(undefined);
      mockAuthenticateAndCheckBan.mockResolvedValue({ error: "banned" });

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "banned" });
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe("unauthenticated user", () => {
    it('returns { error: "unauthorized" } when there is no verified user', async () => {
      mockEnforceIpRateLimit.mockResolvedValue(undefined);
      mockAuthenticateAndCheckBan.mockResolvedValue({
        error: "unauthorized",
      });

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "unauthorized" });
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe("username validation", () => {
    it('returns { error: "username_required" } for a blank username', async () => {
      authorized();

      const result = await registerUsername("   ", undefined, TERMS);

      expect(result).toEqual({ error: "username_required" });
      expect(mockProfileExistsByUserId).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it.each([
      ["a", "too_short"],
      ["this_is_a_very_long_username_x", "too_long"],
      ["Alice", "invalid_format"],
      ["api", "reserved"],
    ])("returns validateUsername's %s error as-is", async (input, expected) => {
      authorized();

      const result = await registerUsername(input, undefined, TERMS);

      expect(result).toEqual({ error: expected });
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe("displayName validation", () => {
    // 入力欄の maxLength は devtools や Server Action の直接呼び出しでは効かない。
    // displayName は varchar(255) なので、ここで弾かないと 50 文字超が保存できる。
    it('returns { error: "display_name_too_long" } for a displayName over the limit', async () => {
      authorized();

      const result = await registerUsername(
        "alice",
        "a".repeat(PROFILE_LIMITS.displayName + 1),
        TERMS,
      );

      expect(result).toEqual({ error: "display_name_too_long" });
      expect(mockProfileExistsByUserId).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("accepts a displayName exactly at the limit", async () => {
      authorized();
      const displayName = "a".repeat(PROFILE_LIMITS.displayName);

      const result = await registerUsername("alice", displayName, TERMS);

      expect(result).toEqual({ success: true });
      expect(mockValues).toHaveBeenCalledWith({
        id: USER.id,
        username: "alice",
        displayName,
      });
    });

    it("measures the trimmed displayName", async () => {
      authorized();

      const result = await registerUsername(
        "alice",
        `  ${"a".repeat(PROFILE_LIMITS.displayName)}  `,
        TERMS,
      );

      expect(result).toEqual({ success: true });
    });
  });

  describe("already registered", () => {
    it('returns { error: "username_already_set" } when a profile already exists', async () => {
      authorized();
      mockProfileExistsByUserId.mockResolvedValue(true);

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "username_already_set" });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("checks existence for the authenticated user", async () => {
      authorized();

      await registerUsername("alice", undefined, TERMS);

      expect(mockProfileExistsByUserId).toHaveBeenCalledWith(USER.id);
    });
  });

  describe("successful registration", () => {
    it("returns { success: true }", async () => {
      authorized();

      const result = await registerUsername("alice", "Alice", TERMS);

      expect(result).toEqual({ success: true });
    });

    it("inserts into profiles with the authenticated user's id", async () => {
      authorized();

      await registerUsername("alice", "Alice", TERMS);

      expect(mockInsert).toHaveBeenCalledWith(profiles);
      expect(mockValues).toHaveBeenCalledWith({
        id: USER.id,
        username: "alice",
        displayName: "Alice",
      });
    });

    it("trims surrounding whitespace from username and displayName", async () => {
      authorized();

      await registerUsername("  alice  ", "  Alice  ", TERMS);

      expect(mockValues).toHaveBeenCalledWith({
        id: USER.id,
        username: "alice",
        displayName: "Alice",
      });
    });

    it("falls back to the username when displayName is omitted", async () => {
      authorized();

      await registerUsername("alice", undefined, TERMS);

      expect(mockValues).toHaveBeenCalledWith({
        id: USER.id,
        username: "alice",
        displayName: "alice",
      });
    });

    it("falls back to the username when displayName is blank", async () => {
      authorized();

      await registerUsername("alice", "   ", TERMS);

      expect(mockValues).toHaveBeenCalledWith({
        id: USER.id,
        username: "alice",
        displayName: "alice",
      });
    });
  });

  /**
   * プロフィールの無いユーザーの退会も、ロックで登録と直列になる。
   * 受付の後にプロフィールを作り直させない。
   */
  describe("account deletion accepted", () => {
    it('returns { error: "unauthorized" } and inserts nothing', async () => {
      authorized();
      mockLockAccountForWrite.mockResolvedValue(false);

      const result = await registerUsername("tsumo_master", undefined, TERMS);

      expect(result).toEqual({ error: "unauthorized" });
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe("insert failures", () => {
    it('maps a UNIQUE violation (23505) to { error: "username_taken" }', async () => {
      authorized();
      mockValues.mockRejectedValue(pgError("23505"));

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "username_taken" });
    });

    it("maps a UNIQUE violation wrapped in a generic Error via cause", async () => {
      authorized();
      mockValues.mockRejectedValue(
        new Error("Failed query", { cause: pgError("23505") }),
      );

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ error: "username_taken" });
    });

    it("rethrows other database errors instead of swallowing them", async () => {
      authorized();
      mockValues.mockRejectedValue(pgError("42P01"));

      await expect(registerUsername("alice", undefined, TERMS)).rejects.toThrow(
        "pg error 42P01",
      );
    });
  });

  /**
   * web のフォームは同意の表示を必ず持つので、同意の無い登録はみなさずに断る。
   * Server Action は外から任意の引数で呼べるので、版の型も信じない。
   */
  describe("terms acceptance", () => {
    it("records an explicit acceptance from the web for the version the form showed", async () => {
      authorized();

      const result = await registerUsername("alice", undefined, TERMS);

      expect(result).toEqual({ success: true });
      expect(mockRecordTermsAcceptance).toHaveBeenCalledWith(
        { insert: mockInsert },
        USER.id,
        TERMS,
        "web",
      );
      expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
    });

    it('refuses with { error: "terms_not_accepted" } when called without a version', async () => {
      authorized();

      // テストコードでの型アサーションは規約上許容されている（引数を省いた直接の呼び出しを模す）
      const callWithoutTerms = registerUsername as (
        username: string,
        displayName?: string,
      ) => ReturnType<typeof registerUsername>;
      const result = await callWithoutTerms("alice");

      expect(result).toEqual({ error: "terms_not_accepted" });
      expect(mockInsert).not.toHaveBeenCalled();
      expect(mockRecordDeemedTermsAcceptance).not.toHaveBeenCalled();
    });

    it('treats a non-string version as missing and refuses with "terms_not_accepted"', async () => {
      authorized();

      const result = await registerUsername(
        "alice",
        undefined,
        // テストコードでの型アサーションは規約上許容されている（外から任意の値で呼ばれたときを模す）
        20261212 as unknown as string,
      );

      expect(result).toEqual({ error: "terms_not_accepted" });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('refuses with { error: "terms_version_mismatch" } when the form showed another version', async () => {
      authorized();

      const result = await registerUsername("alice", undefined, "2000-01-01");

      expect(result).toEqual({ error: "terms_version_mismatch" });
      expect(mockInsert).not.toHaveBeenCalled();
      expect(mockRecordTermsAcceptance).not.toHaveBeenCalled();
    });
  });
});
