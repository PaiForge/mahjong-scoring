import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSessionsRetrieve,
  mockChargesRetrieve,
  mockDisputesRetrieve,
  mockRecordPurchase,
  mockRevoke,
  mockRestore,
} = vi.hoisted(() => ({
  mockDisputesRetrieve: vi.fn(),
  mockRestore: vi.fn(),
  mockSessionsRetrieve: vi.fn(),
  mockChargesRetrieve: vi.fn(),
  mockRecordPurchase: vi.fn(),
  mockRevoke: vi.fn(),
}));

vi.mock("../stripe", () => ({
  getStripe: () => ({
    checkout: { sessions: { retrieve: mockSessionsRetrieve } },
    charges: { retrieve: mockChargesRetrieve },
    disputes: { retrieve: mockDisputesRetrieve },
  }),
}));
vi.mock("../purchases", () => ({
  recordPurchaseFromCheckoutSession: mockRecordPurchase,
  revokePurchaseByPaymentIntent: mockRevoke,
  restoreDisputedPurchaseByPaymentIntent: mockRestore,
}));

import {
  dispatchStripeEvent,
  handleChargeDispute,
  handleChargeRefunded,
  handleCheckoutSessionCompleted,
} from "../webhook-handlers";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("handleCheckoutSessionCompleted", () => {
  it("line_items を展開して Session を取り直し、購入を記録する", async () => {
    const session = { id: "cs_1" };
    mockSessionsRetrieve.mockResolvedValue(session);
    mockRecordPurchase.mockResolvedValue({
      outcome: "recorded",
      purchaseId: "p1",
    });

    const result = await handleCheckoutSessionCompleted("cs_1");

    expect(mockSessionsRetrieve).toHaveBeenCalledWith("cs_1", {
      expand: ["line_items"],
    });
    expect(mockRecordPurchase).toHaveBeenCalledWith(session);
    expect(result).toEqual({ outcome: "recorded", purchaseId: "p1" });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("見送られたらログを残す（投げない）", async () => {
    mockSessionsRetrieve.mockResolvedValue({ id: "cs_1" });
    mockRecordPurchase.mockResolvedValue({
      outcome: "ignored",
      reason: "unknownCheckout",
    });

    const result = await handleCheckoutSessionCompleted("cs_1");

    expect(result).toEqual({ outcome: "ignored", reason: "unknownCheckout" });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.anything(),
    );
  });
});

describe("handleChargeRefunded", () => {
  it("全額返金なら PaymentIntent で購入を取り消す", async () => {
    mockChargesRetrieve.mockResolvedValue({
      payment_intent: "pi_1",
      amount: 480,
      amount_refunded: 480,
    });
    mockRevoke.mockResolvedValue(true);

    expect(await handleChargeRefunded("ch_1")).toEqual({ outcome: "revoked" });
    expect(mockRevoke).toHaveBeenCalledWith("pi_1", "refunded");
  });

  it("部分返金は取り消さない", async () => {
    mockChargesRetrieve.mockResolvedValue({
      payment_intent: "pi_1",
      amount: 480,
      amount_refunded: 100,
    });

    expect(await handleChargeRefunded("ch_1")).toEqual({
      outcome: "partialRefund",
    });
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it("該当する購入が無ければ notFound", async () => {
    mockChargesRetrieve.mockResolvedValue({
      payment_intent: { id: "pi_obj" },
      amount: 480,
      amount_refunded: 480,
    });
    mockRevoke.mockResolvedValue(false);

    expect(await handleChargeRefunded("ch_1")).toEqual({ outcome: "notFound" });
    expect(mockRevoke).toHaveBeenCalledWith("pi_obj", "refunded");
  });

  it("PaymentIntent の無い Charge は何もしない", async () => {
    mockChargesRetrieve.mockResolvedValue({
      payment_intent: null,
      amount: 480,
      amount_refunded: 480,
    });
    expect(await handleChargeRefunded("ch_1")).toEqual({
      outcome: "noPaymentIntent",
    });
  });
});

describe("handleChargeDispute", () => {
  it.each(["needs_response", "under_review", "lost"])(
    "代金を引き上げられた状態（%s）なら異議を理由に取り消す",
    async (status) => {
      mockDisputesRetrieve.mockResolvedValue({
        payment_intent: "pi_1",
        status,
      });
      mockRevoke.mockResolvedValue(true);

      expect(await handleChargeDispute("dp_1")).toEqual({ outcome: "revoked" });
      expect(mockRevoke).toHaveBeenCalledWith("pi_1", "disputed");
      expect(mockRestore).not.toHaveBeenCalled();
    },
  );

  it("取り消し済みへの再送は unchanged", async () => {
    mockDisputesRetrieve.mockResolvedValue({
      payment_intent: { id: "pi_obj" },
      status: "lost",
    });
    mockRevoke.mockResolvedValue(false);

    expect(await handleChargeDispute("dp_1")).toEqual({ outcome: "unchanged" });
    expect(mockRevoke).toHaveBeenCalledWith("pi_obj", "disputed");
  });

  it("こちらの勝ちで閉じたら、異議の取り消しを戻す", async () => {
    mockDisputesRetrieve.mockResolvedValue({
      payment_intent: "pi_1",
      status: "won",
    });
    mockRestore.mockResolvedValue(true);

    expect(await handleChargeDispute("dp_1")).toEqual({ outcome: "restored" });
    expect(mockRestore).toHaveBeenCalledWith("pi_1");
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it("戻す行が無い勝ち（再送・返金で取り消した行）は unchanged", async () => {
    mockDisputesRetrieve.mockResolvedValue({
      payment_intent: "pi_1",
      status: "won",
    });
    mockRestore.mockResolvedValue(false);

    expect(await handleChargeDispute("dp_1")).toEqual({ outcome: "unchanged" });
  });

  it.each([
    "warning_needs_response",
    "warning_under_review",
    "warning_closed",
    "prevented",
  ])("代金が動いていない状態（%s）では何もしない", async (status) => {
    mockDisputesRetrieve.mockResolvedValue({ payment_intent: "pi_1", status });

    expect(await handleChargeDispute("dp_1")).toEqual({ outcome: "inquiry" });
    expect(mockRevoke).not.toHaveBeenCalled();
    expect(mockRestore).not.toHaveBeenCalled();
  });

  it("PaymentIntent の無い異議は何もしない", async () => {
    mockDisputesRetrieve.mockResolvedValue({
      payment_intent: null,
      status: "lost",
    });

    expect(await handleChargeDispute("dp_1")).toEqual({
      outcome: "noPaymentIntent",
    });
  });
});

describe("dispatchStripeEvent", () => {
  it.each([
    "charge.dispute.created",
    "charge.dispute.funds_withdrawn",
    "charge.dispute.funds_reinstated",
    "charge.dispute.closed",
  ])("%s は異議の id で取り直して処理する", async (type) => {
    mockDisputesRetrieve.mockResolvedValue({
      payment_intent: "pi_1",
      // payload の状態ではなく、取り直した現在の状態で決める
      status: "won",
    });
    mockRestore.mockResolvedValue(true);

    const handled = await dispatchStripeEvent({
      type,
      data: { object: { id: "dp_9", status: "needs_response" } },
    } as unknown as Parameters<typeof dispatchStripeEvent>[0]);

    expect(handled).toBe(true);
    expect(mockDisputesRetrieve).toHaveBeenCalledWith("dp_9");
    expect(mockRestore).toHaveBeenCalledWith("pi_1");
  });

  it("checkout.session.completed は Session の id で記録処理へ", async () => {
    mockSessionsRetrieve.mockResolvedValue({ id: "cs_9" });
    mockRecordPurchase.mockResolvedValue({ outcome: "duplicate" });

    const handled = await dispatchStripeEvent(
      // テストでは Event の最小形だけを渡す
      {
        type: "checkout.session.completed",
        data: { object: { id: "cs_9" } },
      } as unknown as Parameters<typeof dispatchStripeEvent>[0],
    );

    expect(handled).toBe(true);
    expect(mockSessionsRetrieve).toHaveBeenCalledWith("cs_9", {
      expand: ["line_items"],
    });
  });

  it("購読していない種別は無視し false を返す", async () => {
    const handled = await dispatchStripeEvent({
      type: "customer.created",
      data: { object: { id: "cus_1" } },
    } as unknown as Parameters<typeof dispatchStripeEvent>[0]);

    expect(handled).toBe(false);
    expect(mockSessionsRetrieve).not.toHaveBeenCalled();
    expect(mockChargesRetrieve).not.toHaveBeenCalled();
  });
});
