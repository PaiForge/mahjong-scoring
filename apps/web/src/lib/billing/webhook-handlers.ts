import "server-only";
import type Stripe from "stripe";

import { logExternalError } from "@/lib/log-error";

import {
  recordPurchaseFromCheckoutSession,
  restoreDisputedPurchaseByPaymentIntent,
  revokePurchaseByPaymentIntent,
  type RecordPurchaseResult,
} from "./purchases";
import { PurchaseRevokeReason } from "./revoke-reason";
import { getStripe } from "./stripe";
import { retrieveCheckoutSession } from "./stripe-objects";

/**
 * Stripe Webhook の各イベントの処理
 * Webhook処理
 *
 * 受け口（`api/stripe/webhook/route.ts`）は署名検証と重複排除だけを行い、
 * 中身の処理はここに置く。どの処理も **payload の状態をそのまま書かず**、
 * Stripe から現在値を取り直してから書く。イベントは順不同で届きうるので、
 * 届いた時点の古い状態で上書きしない。
 *
 * 回復不能な見送り（知らない価格・未登録の顧客）は結果として返し、受け口は
 * 200 を返す。500 で再送させ続けるとエンドポイントのエラー率が上がり、
 * Stripe 側で無効化されうる。投げるのは DB 障害など一時的な失敗だけ。
 */

/**
 * `checkout.session.completed` — 購入を記録する
 * Checkout完了処理
 *
 * `line_items` は payload に載らないので、展開して取り直す。
 */
export async function handleCheckoutSessionCompleted(
  sessionId: string,
): Promise<RecordPurchaseResult> {
  const session = await retrieveCheckoutSession(sessionId);
  const result = await recordPurchaseFromCheckoutSession(session);
  if (result.outcome === "ignored") {
    logExternalError(
      "stripe-webhook",
      `checkout.session.completed ignored (${result.reason}) for ${sessionId}`,
      undefined,
    );
  }
  return result;
}

/** `charge.refunded` の処理結果 */
export type ChargeRefundedResult =
  | { readonly outcome: "revoked" }
  | { readonly outcome: "partialRefund" }
  | { readonly outcome: "noPaymentIntent" }
  | { readonly outcome: "notFound" };

/**
 * `charge.refunded` — 全額返金なら特典を取り消す
 * 返金処理
 *
 * 部分返金は取り消さない（運用者が意図して一部だけ返した場合）。Charge は
 * 取り直して現在の `amount_refunded` で判定する。
 */
export async function handleChargeRefunded(
  chargeId: string,
): Promise<ChargeRefundedResult> {
  const charge = await getStripe().charges.retrieve(chargeId);
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!paymentIntentId) return { outcome: "noPaymentIntent" };

  if (charge.amount_refunded < charge.amount) {
    return { outcome: "partialRefund" };
  }

  const revoked = await revokePurchaseByPaymentIntent(
    paymentIntentId,
    PurchaseRevokeReason.Refunded,
  );
  return { outcome: revoked ? "revoked" : "notFound" };
}

/** `charge.dispute.*` の処理結果 */
export type ChargeDisputeResult =
  | { readonly outcome: "revoked" }
  | { readonly outcome: "restored" }
  | { readonly outcome: "unchanged" }
  | { readonly outcome: "inquiry" }
  | { readonly outcome: "noPaymentIntent" };

/**
 * `charge.dispute.*` — 異議で代金を引き上げられたら特典を取り消し、勝ったら戻す
 * 異議申し立て処理
 *
 * カードで買ってからカード会社に異議を申し立てると、代金は引き上げられるのに
 * `charge.refunded` は届かない。異議を取り直し、現在の状態で決める:
 *
 * - `needs_response` / `under_review` / `lost` — 代金は引き上げられている。
 *   理由 `disputed` で取り消す（結論を待たない。待つと審査の数か月のあいだ
 *   代金なしで特典が残る）
 * - `won` — 代金が戻った。`disputed` の取り消しだけを戻す
 * - それ以外（`warning_*` の照会・`prevented`）— 代金は動いていないので何もしない
 *
 * 取り消しも復元も、既にその状態の行には何もしないので、同じイベントの再送や
 * 4 種のイベントの順不同で結果は変わらない（`unchanged`）。購入の行が無いときも
 * `unchanged` — 500 で再送させても行は現れない。
 */
export async function handleChargeDispute(
  disputeId: string,
): Promise<ChargeDisputeResult> {
  const dispute = await getStripe().disputes.retrieve(disputeId);
  const paymentIntentId =
    typeof dispute.payment_intent === "string"
      ? dispute.payment_intent
      : dispute.payment_intent?.id;
  if (!paymentIntentId) return { outcome: "noPaymentIntent" };

  switch (dispute.status) {
    case "needs_response":
    case "under_review":
    case "lost": {
      const revoked = await revokePurchaseByPaymentIntent(
        paymentIntentId,
        PurchaseRevokeReason.Disputed,
      );
      return { outcome: revoked ? "revoked" : "unchanged" };
    }
    case "won": {
      const restored =
        await restoreDisputedPurchaseByPaymentIntent(paymentIntentId);
      return { outcome: restored ? "restored" : "unchanged" };
    }
    default:
      return { outcome: "inquiry" };
  }
}

/**
 * 購読イベントを振り分ける。処理したら true、購読していない種別なら false
 * イベント振り分け
 *
 * `Stripe.Event` は `type` で判別できるユニオンなので、`switch` で絞れば
 * `event.data.object` の型が決まる（型アサーション不要）。
 *
 * 購読していない種別（Dashboard で手で足した場合や、`stripe listen` が全種別を
 * 転送してくるローカル）は何もせず false を返す。受け口はそれを処理済みとして
 * 記録しない — 記録すると表がノイズで膨らむだけで、後から購読に足したときに
 * 「処理済み」として捨てられる事故も防げる。
 */
export async function dispatchStripeEvent(
  event: Stripe.Event,
): Promise<boolean> {
  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutSessionCompleted(event.data.object.id);
      return true;
    case "charge.refunded":
      await handleChargeRefunded(event.data.object.id);
      return true;
    case "charge.dispute.created":
    case "charge.dispute.funds_withdrawn":
    case "charge.dispute.funds_reinstated":
    case "charge.dispute.closed":
      await handleChargeDispute(event.data.object.id);
      return true;
    default:
      return false;
  }
}
