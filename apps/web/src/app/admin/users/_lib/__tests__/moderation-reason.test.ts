import { describe, expect, it } from "vitest";

import {
  MODERATION_REASON_MAX_LENGTH,
  normalizeModerationReason,
} from "../moderation-reason";

describe("normalizeModerationReason", () => {
  it("前後の空白を除いて返す", () => {
    expect(normalizeModerationReason("  規約違反  ")).toBe("規約違反");
  });

  it("空と上限超えは undefined", () => {
    expect(normalizeModerationReason("   ")).toBeUndefined();
    expect(
      normalizeModerationReason("x".repeat(MODERATION_REASON_MAX_LENGTH + 1)),
    ).toBeUndefined();
    expect(
      normalizeModerationReason("x".repeat(MODERATION_REASON_MAX_LENGTH)),
    ).toHaveLength(MODERATION_REASON_MAX_LENGTH);
  });

  // Server Action の引数をそのまま受ける。型は呼び出し側の約束でしかない
  it.each([undefined, null, 1, ["理由"], { trim: "x" }])(
    "文字列でない値（%j）は投げずに undefined",
    (reason) => {
      expect(normalizeModerationReason(reason)).toBeUndefined();
    },
  );
});
