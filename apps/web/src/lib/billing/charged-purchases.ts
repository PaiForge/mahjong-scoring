import { isNull, sql, type SQL } from "drizzle-orm";

import { purchases } from "@/lib/db";

import { AppleEnvironment, GoogleEnvironment } from "./environment";

/**
 * 実際に課金され、取り消されていない購入の条件
 * 課金済み購入条件
 *
 * テストの購入 — App Store の Sandbox と Google Play の Test — は課金されていない
 * ので除く。`apple_environment` / `google_environment` はその決済元以外の行で NULL
 * なので、`<>` ではなく `IS DISTINCT FROM` で NULL を残す。
 *
 * 追加購入の禁止（`checkout-state.ts`）と、管理画面の購入者数
 * （`app/admin/_lib/dashboard/pro-buyers.ts`）が使う。画面側の同じ規則は
 * `plan-status.ts` の `blocksNewPurchase`。特典の有無の判定
 * （`lib/entitlements/has-benefit.ts`）はテストの購入も数えるので、これを使わない。
 */
export function chargedPurchaseConditions(): SQL[] {
  return [
    isNull(purchases.revokedAt),
    sql`${purchases.appleEnvironment} IS DISTINCT FROM ${AppleEnvironment.Sandbox}`,
    sql`${purchases.googleEnvironment} IS DISTINCT FROM ${GoogleEnvironment.Test}`,
  ];
}
