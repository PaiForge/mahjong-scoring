import { describe, expect, it } from "vitest";

import {
  signupMethodOf,
  signupPlatformOf,
  signupProgressOf,
} from "../signup-buckets";

describe("signupProgressOf", () => {
  it("プロフィールがあれば登録完了、無ければメール確認の有無で分ける", () => {
    const confirmed = { email_confirmed_at: "2026-12-01T00:00:00Z" };
    expect(signupProgressOf({}, true)).toBe("completed");
    expect(signupProgressOf(confirmed, false)).toBe("noUsername");
    expect(signupProgressOf({}, false)).toBe("emailUnconfirmed");
  });
});

describe("signupMethodOf", () => {
  it("知らない値と値の無い人は unknown", () => {
    expect(signupMethodOf({ app_metadata: { provider: "google" } })).toBe(
      "google",
    );
    expect(signupMethodOf({ app_metadata: { provider: "github" } })).toBe(
      "unknown",
    );
    expect(signupMethodOf({ app_metadata: {} })).toBe("unknown");
  });
});

describe("signupPlatformOf", () => {
  it("記録の無い人は unrecorded", () => {
    expect(signupPlatformOf("ios")).toBe("ios");
    expect(signupPlatformOf(null)).toBe("unrecorded");
    expect(signupPlatformOf(undefined)).toBe("unrecorded");
  });
});
