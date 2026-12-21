import "server-only";
import type Stripe from "stripe";

import { getStripe } from "./stripe";

/**
 * Checkout Session を、購入の記録に渡せる形で Stripe から取り直す
 * Checkout Session取得
 *
 * `line_items` は Webhook の payload にも素の取得にも載らないので、必ず展開する。
 * 購入の記録（`recordPurchaseFromCheckoutSession`）は `line_items` の無い
 * Session を `missingLineItems` として黙って見送るため、取り直す経路がそれぞれ
 * 展開を書くと、付け忘れた経路の購入が記録されない。
 *
 * @param sessionId - Checkout Session の id（`cs_...`）
 */
export function retrieveCheckoutSession(
  sessionId: string,
): Promise<Stripe.Checkout.Session> {
  return getStripe().checkout.sessions.retrieve(sessionId, {
    expand: ["line_items"],
  });
}

/**
 * Stripe の参照フィールドから id を取る
 * Stripe参照ID取得
 *
 * Stripe の参照（`payment_intent`・`customer` 等）は、展開していなければ id の
 * 文字列、展開していればオブジェクトで返る。どちらで届いても id にする。
 * 参照が無ければ undefined。
 */
export function stripeIdOf(
  value: string | { readonly id: string } | null | undefined,
): string | undefined {
  return typeof value === "string" ? value : value?.id;
}
