/**
 * App Store の検証済みの取引のテスト用ファクトリ
 * 検証済み取引フィクスチャ
 *
 * 全項目を埋めた 1 件を返す。既定は「買い切り・Production・980 円・2026-10-11 購入・
 * 購入者の ID なし・取り消しなし」。購入者・商品・日時に依るテストは、依存する値を
 * overrides で明示して渡す（既定に頼らない）。
 *
 * このモジュールはテスト専用。アプリ本体から import しないこと。
 */
import type { AppleTransaction } from "./verifier";

export function makeAppleTransaction(
  overrides: Partial<AppleTransaction> = {},
): AppleTransaction {
  return {
    transactionId: "2000000000000001",
    originalTransactionId: "2000000000000001",
    bundleId: "help.mahjong.score",
    productId: "help.mahjong.score.pro.lifetime",
    type: "Non-Consumable",
    inAppOwnershipType: "PURCHASED",
    purchaseDate: new Date("2026-10-11T00:00:00Z"),
    appAccountToken: undefined,
    revocationDate: undefined,
    environment: "Production",
    price: 980000,
    currency: "JPY",
    ...overrides,
  };
}
