import {
  OFFER_KEYS,
  type OfferKey,
  type PlanKey,
} from "@mahjong-scoring/features/billing/plans";

/**
 * 売り方ごとの Product ID を持つ環境変数名（App Store と Google Play で別の表を持つ）
 * Product ID環境変数名の表
 */
export type IapProductIdEnvNames = Readonly<
  Record<PlanKey, Readonly<Record<OfferKey, string>>>
>;

/** アプリで売る売り方とその Product ID */
export type IapProductIds = Readonly<Partial<Record<OfferKey, string>>>;

/**
 * アプリで売る売り方とその Product ID を環境変数から読む。買い切りが無ければ undefined
 * Product ID読み取り
 *
 * 買い切りは必須、30 日パスは任意。パスの Product ID を外すと、アプリには
 * 買い切りだけが並ぶ（web の Stripe のパスはそのまま売る）。App Store と
 * Google Play で同じ規則にする。
 */
export function readIapProductIds(
  names: IapProductIdEnvNames,
): IapProductIds | undefined {
  const pass = process.env[names.pro.pass];
  const lifetime = process.env[names.pro.lifetime];
  if (!lifetime) return undefined;
  return pass ? { pass, lifetime } : { lifetime };
}

/**
 * Product ID から売り方を引く。販売していない・知らない Product ID なら undefined
 * 売り方の逆引き
 */
export function offerKeyOfIapProductId(
  ids: IapProductIds | undefined,
  productId: string,
): OfferKey | undefined {
  if (!ids) return undefined;
  return OFFER_KEYS.find((offer) => ids[offer] === productId);
}
