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
