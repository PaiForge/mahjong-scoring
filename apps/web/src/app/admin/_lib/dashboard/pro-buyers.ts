import "server-only";

import { and, isNull, min, sql } from "drizzle-orm";

import { AppleEnvironment, GoogleEnvironment } from "@/lib/billing/environment";
import { db, purchases } from "@/lib/db";
import { activeEntitlementConditions } from "@/lib/entitlements/has-benefit";
import { jstDayKey } from "@mahjong-scoring/features/jst";

/**
 * 数える購入の条件（取り消しとテストの購入を除く）
 * 有料購入
 *
 * App Store の Sandbox と Google Play の Test は課金されていない。環境の列は他の
 * 決済元の行で NULL なので、`<>` ではなく `IS DISTINCT FROM` で比べる
 * （`lib/billing/checkout-state.ts` と同じ）。
 */
function paidPurchase() {
  return and(
    isNull(purchases.revokedAt),
    sql`${purchases.appleEnvironment} IS DISTINCT FROM ${AppleEnvironment.Sandbox}`,
    sql`${purchases.googleEnvironment} IS DISTINCT FROM ${GoogleEnvironment.Test}`,
  );
}

/**
 * 初めて Pro を購入した日（JST）を、購入した人ごとに 1 つ返す
 * 初回購入日
 *
 * 期間パスは切れるたびに買い直すので、件数を数えると同じ人が何度も入る。新しく
 * 購入した人の数を見るため、1 人につき最初の購入だけを見る。返金された購入と、
 * 運営が付与した VIP は入らない。退会した人は購入の行が消えるので抜ける。
 */
export async function getFirstPurchaseDates(): Promise<readonly string[]> {
  const rows = await db
    .select({ first: min(purchases.createdAt) })
    .from(purchases)
    .where(paidPurchase())
    .groupBy(purchases.userId);
  return rows.flatMap(({ first }) =>
    first === null ? [] : [jstDayKey(first)],
  );
}

/** いま Pro の購入が有効な人数と、これまでに購入した人数 */
export async function countProBuyers(
  now: Date,
): Promise<{ readonly active: number; readonly ever: number }> {
  const inEffect = and(...activeEntitlementConditions(purchases, now));
  const [row] = await db
    .select({
      active: sql<number>`(count(distinct ${purchases.userId}) filter (where ${inEffect}))::int`,
      ever: sql<number>`count(distinct ${purchases.userId})::int`,
    })
    .from(purchases)
    .where(paidPurchase());
  return { active: row?.active ?? 0, ever: row?.ever ?? 0 };
}
