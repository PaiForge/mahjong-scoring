import { describe, expect, it } from "vitest";

import {
  NOTIFICATION_TYPES,
  NotificationType,
  isNotificationType,
  notificationAppearance,
} from "./types";

describe("NotificationType", () => {
  it("種別の値は保存されるデータなので、既知の文字列のまま変わらない", () => {
    expect([...NOTIFICATION_TYPES].sort()).toEqual([
      "benefit_grant_revoked",
      "benefit_granted",
      "plan_expired",
      "purchase_completed",
      "purchase_revoked",
    ]);
  });

  it("isNotificationType は登録済みの値だけを通す", () => {
    expect(isNotificationType(NotificationType.PlanExpired)).toBe(true);
    expect(isNotificationType("follow")).toBe(false);
    expect(isNotificationType(undefined)).toBe(false);
  });
});

describe("notificationAppearance", () => {
  it("購入の完了は良い知らせのチェック", () => {
    expect(notificationAppearance(NotificationType.PurchaseCompleted)).toEqual({
      tone: "good",
      icon: "check",
    });
  });

  it("運営からの付与は良い知らせのプレゼント", () => {
    expect(notificationAppearance(NotificationType.BenefitGranted)).toEqual({
      tone: "good",
      icon: "gift",
    });
  });

  it("購入の取り消しと付与の取り消しはどちらも取り消しのバツ", () => {
    expect(notificationAppearance(NotificationType.PurchaseRevoked)).toEqual({
      tone: "revoked",
      icon: "close",
    });
    expect(
      notificationAppearance(NotificationType.BenefitGrantRevoked),
    ).toEqual({ tone: "revoked", icon: "close" });
  });

  it("期限切れは中立の時計", () => {
    expect(notificationAppearance(NotificationType.PlanExpired)).toEqual({
      tone: "neutral",
      icon: "clock",
    });
  });

  it("登録に無い種別は期限切れと同じ中立の時計にする", () => {
    expect(notificationAppearance("unknown_type")).toEqual({
      tone: "neutral",
      icon: "clock",
    });
  });
});
