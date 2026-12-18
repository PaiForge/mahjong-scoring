import type Stripe from "stripe";

/**
 * アプリが購読する Stripe Webhook イベント
 * Webhookイベント一覧
 *
 * Webhook エンドポイントの登録（`scripts/stripe-bootstrap.ts`）と、受け口
 * （`src/app/api/stripe/webhook/route.ts`）の両方がこの一覧を参照する。
 * 片方だけ増やすと「届くのに処理しない」「処理できるのに届かない」になる。
 *
 * - `checkout.session.completed` — 購入の記録。Checkout 完了の着地と二重に
 *   受け、`stripe_checkout_session_id` の UNIQUE で 1 行にする
 * - `charge.refunded` — 全額返金による特典の取り消し
 * - `charge.dispute.*` — カードの異議申し立て（チャージバック）。代金を
 *   引き上げられたら特典を取り消し、こちらの勝ちで閉じたら戻す。4 種とも
 *   同じ処理（`handleChargeDispute`）が異議の現在の状態を取り直して決めるので、
 *   どれが先に届いても、届かないものがあっても結果は同じ。`funds_withdrawn` は
 *   照会（代金が動かない段階）から正式な異議へ進んだときにも届く
 */
export const STRIPE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.funds_withdrawn",
  "charge.dispute.funds_reinstated",
  "charge.dispute.closed",
] as const satisfies readonly Stripe.WebhookEndpointCreateParams.EnabledEvent[];
