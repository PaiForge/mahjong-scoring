import type { BenefitGrant, Purchase } from "@/lib/db";

import { PurchaseKind } from "@mahjong-scoring/features/billing/plans";
import {
  isPurchaseProvider,
  PurchaseProvider,
} from "@mahjong-scoring/features/billing/provider";
import type { PurchaseState } from "@mahjong-scoring/features/billing/purchase-state";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";
import {
  formatJstDateLong,
  JST_TIME_ZONE,
} from "@mahjong-scoring/features/jst";

import { AppleEnvironment, GoogleEnvironment } from "./environment";

/**
 * 購入記録と手動付与から導く「いまの状態」
 * プラン状態
 *
 * - `lifetime` — 有効な買い切りを持つ
 * - `pass` — 有効なパスを持つ。`until` は現在開始済みの購入の期限
 * - `granted` — 手動付与で Pro。`until` は期限、無期限なら undefined
 * - `free` — どれも無い
 *
 * 特典の有無は `lib/entitlements/has-benefit.ts` が決める。ここは
 * マイページの表示のための要約で、判定には使わない。
 *
 * パスと期限付きの付与が重なるときは、後に切れる方の種類で出す
 * （「〜まで」が Pro の終わりを指すようにする）。
 */
export type PlanStatus =
  | { readonly kind: "lifetime" }
  | { readonly kind: "pass"; readonly until: Date }
  | { readonly kind: "granted"; readonly until: Date | undefined }
  | { readonly kind: "free" };

/**
 * 購入履歴 1 行の状態（語彙はアプリ向け API と共有するため features に置く）
 * 購入状態
 */
export type { PurchaseState };

/** 購入の状態（表示用） */
export function purchaseStateOf(purchase: Purchase, now: Date): PurchaseState {
  if (purchase.revokedAt) return "refunded";
  if (purchase.expiresAt && purchase.expiresAt <= now) return "expired";
  if (purchase.startsAt > now) return "scheduled";
  return "active";
}

/**
 * この購入がある間は追加購入を売らないか（販売可否の規則）
 * 追加購入の禁止
 *
 * 取り消されておらず、期限内か永久の購入。開始待ち（`scheduled`）も含む —
 * 重ね買いを許すと先行分の返金時に後続の開始日をどうするかが生じるため、
 * 有効な購入がある間は売り方を問わず売らない。手動付与は購入ではないので
 * この規則の対象外（付与だけの人は買える）。特典の有無の判定
 * （`lib/entitlements/has-benefit.ts`）とは別の問いなので混ぜない。
 *
 * テストの購入 — App Store の Sandbox（TestFlight・審査・開発中の課金）と
 * Google Play の Test（ライセンステスターの購入・開発用のモック購入）。どちらも
 * 実際には課金されない — は追加購入を止めない。テスターや審査が同じアカウントで
 * 買い直して購入の流れを何度でも試せるようにするため。Google の Test も
 * Apple の Sandbox と同じ規則に揃える。特典の判定（`has-benefit.ts`）では
 * Production と同じに扱う — Sandbox / Test の購入は許可リストのユーザーに
 * しか記録されない。
 *
 * 購入手続きの SQL 側（`checkout-state.ts` の `hasUnexpiredPurchase`）と
 * 同じ条件。マイページの「購入する」の表示とサーバーの拒否が食い違わないよう、
 * 画面側はこちらを使い、条件を直接書き直さない（画面は付与中も導線を隠す —
 * {@link offersPurchase}）。
 */
export function blocksNewPurchase(purchase: Purchase, now: Date): boolean {
  if (
    (purchase.provider === PurchaseProvider.Apple &&
      purchase.appleEnvironment === AppleEnvironment.Sandbox) ||
    (purchase.provider === PurchaseProvider.Google &&
      purchase.googleEnvironment === GoogleEnvironment.Test)
  )
    return false;
  const state = purchaseStateOf(purchase, now);
  return state === "active" || state === "scheduled";
}

/**
 * 購入の決済元
 * 決済元
 *
 * `purchases.provider` は varchar なので `PurchaseProvider` に絞る。DB の
 * CHECK が `stripe` / `apple` / `google` 以外を弾くので知らない値は実際には来ないが、
 * 来たら列の DEFAULT と同じ `stripe` に倒す。
 */
export function purchaseProviderOf(
  purchase: Pick<Purchase, "provider">,
): PurchaseProvider {
  return isPurchaseProvider(purchase.provider)
    ? purchase.provider
    : PurchaseProvider.Stripe;
}

/**
 * 手動付与 1 行の状態
 * 付与状態
 *
 * - `revoked` — 取り消し済み
 * - `expired` — 期限切れ
 * - `active` — 有効（無期限は常にこれ）
 *
 * 付与は常に付与時刻から始まるので、購入の `scheduled` に当たる状態は無い。
 * マイページと管理画面の一覧の両方が使う。
 */
export type BenefitGrantState = "revoked" | "expired" | "active";

/** 付与の状態（表示用） */
export function benefitGrantStateOf(
  grant: BenefitGrant,
  now: Date,
): BenefitGrantState {
  if (grant.revokedAt) return "revoked";
  if (grant.expiresAt && grant.expiresAt <= now) return "expired";
  return "active";
}

/** いまの状態（表示用） */
export function planStatusOf(
  purchases: readonly Purchase[],
  grants: readonly BenefitGrant[],
  now: Date,
): PlanStatus {
  const validPurchases = purchases.filter(
    (purchase) => purchaseStateOf(purchase, now) === "active",
  );
  if (
    validPurchases.some((purchase) => purchase.kind === PurchaseKind.Lifetime)
  ) {
    return { kind: "lifetime" };
  }

  const activeGrants = grants.filter((grant) => isGrantInEffect(grant, now));
  if (activeGrants.some((grant) => !grant.expiresAt)) {
    return { kind: "granted", until: undefined };
  }

  // 開始済みの購入と付与だけを現在の状態に含める。開始待ちは履歴に表示する。
  // 種類は最後の期限を持つ方（パス / 付与）。期限が同じならパス（先に並べた方）
  const timed: readonly TimedPlanStatus[] = [
    ...validPurchases.map((purchase) =>
      timedStatus("pass", purchase.expiresAt, now),
    ),
    ...activeGrants.map((grant) =>
      timedStatus("granted", grant.expiresAt, now),
    ),
  ].filter((status) => status !== undefined);
  const latest = timed.reduce<TimedPlanStatus | undefined>(
    (best, status) =>
      best === undefined || status.until > best.until ? status : best,
    undefined,
  );
  return latest ?? { kind: "free" };
}

/**
 * 有効（開始済み・未取消・期限内）な手動付与か
 *
 * `planStatusOf` が「いまの状態」に数える付与と同じ条件。
 */
function isGrantInEffect(grant: BenefitGrant, now: Date): boolean {
  return grant.startsAt <= now && benefitGrantStateOf(grant, now) === "active";
}

/**
 * プラン状況の画面に購入の導線（「Pro を購入する」）を出すか
 * 購入導線の表示
 *
 * 追加購入を売らない購入（{@link blocksNewPurchase}）があるとき、または有効な
 * 手動付与があるときは出さない。付与で Pro になっている人に購入を勧めると、
 * 「運営から付与された」と並んで紛らわしく、期限付きの付与と重ねてパスを買うと
 * 重なった日数が無駄になる。付与が切れれば状態は無料に戻り、導線もまた出る。
 *
 * 付与中の購入そのものは止めない — 購入手続き（Checkout・アプリ内課金の記録）は
 * {@link blocksNewPurchase} の規則だけで判断し、料金ページから自分で買いに行く人
 * （応援で買い切りを買う等）は買える。ここは導線を出すかの問いで、販売可否とは別。
 * web のマイページとアプリ向け API の `canPurchase` が同じこの関数を読む。
 */
export function offersPurchase(
  purchases: readonly Purchase[],
  grants: readonly BenefitGrant[],
  now: Date,
): boolean {
  return (
    purchaseBlockOf(purchases, now).kind === "none" &&
    !grants.some((grant) => isGrantInEffect(grant, now))
  );
}

/**
 * いま追加購入を売らない理由（販売可否の要約）
 * 追加購入の停止理由
 *
 * - `none` — 売る（{@link blocksNewPurchase} に当たる購入が無い）
 * - `lifetime` — 買い切りがあるので、この先も売らない
 * - `until` — 期限付きの購入（パス）がある間だけ売らない。`until` は止めている
 *   購入の中で最も遅い期限で、これを過ぎれば買える。`inUse` は止めている購入の
 *   どれかが開始済みか（false は開始待ちだけ — 止まっているが、まだ使えていない）
 *
 * 料金ページの購入ボタンの出し分けが読む。{@link PlanStatus} とは別の問いなので
 * 別に持つ — プラン状況は手動付与を含めた「いまの Pro の出どころ」を 1 つ選ぶため、
 * 次のときに販売可否とずれる:
 *
 * - パスより後に切れる付与がある → 状況は `granted`（期限は付与のもの）だが、
 *   止めているのはパスで、買えるようになるのはパスの期限
 * - 開始待ちの購入だけ → 状況は `free` だが売らない
 * - Sandbox / Test の購入だけ → 状況は `pass` / `lifetime` だが売る
 * - 付与だけ → 状況は `granted` だが売る（付与は購入を止めない）
 */
export type PurchaseBlock =
  | { readonly kind: "none" }
  | { readonly kind: "lifetime" }
  | {
      readonly kind: "until";
      readonly until: Date;
      readonly inUse: boolean;
    };

/**
 * いま追加購入を売らない理由を導く
 * 追加購入の停止理由の導出
 *
 * 購入手続きのサーバー側の拒否（`checkout-state.ts` の `hasUnexpiredPurchase`）と
 * 同じ規則（{@link blocksNewPurchase}）で数える。`none` 以外のとき、Checkout は
 * `alreadyActive` で拒む。
 */
export function purchaseBlockOf(
  purchases: readonly Purchase[],
  now: Date,
): PurchaseBlock {
  const blocking = purchases.filter((purchase) =>
    blocksNewPurchase(purchase, now),
  );
  let until: Date | undefined;
  for (const { expiresAt } of blocking) {
    // 期限なし（買い切り）が 1 つでもあれば、期限付きの購入に依らず売らない
    if (expiresAt === null) return { kind: "lifetime" };
    if (until === undefined || expiresAt > until) until = expiresAt;
  }
  if (until === undefined) return { kind: "none" };
  return {
    kind: "until",
    until,
    inUse: blocking.some(
      (purchase) => purchaseStateOf(purchase, now) === "active",
    ),
  };
}

/** 期限付きの状態（パスか期限付きの付与） */
interface TimedPlanStatus {
  readonly kind: "pass" | "granted";
  readonly until: Date;
}

/** 期限が `now` より後なら期限付きの状態、無期限か期限切れなら undefined */
function timedStatus(
  kind: TimedPlanStatus["kind"],
  expiresAt: Date | null,
  now: Date,
): TimedPlanStatus | undefined {
  return expiresAt && expiresAt > now ? { kind, until: expiresAt } : undefined;
}

/**
 * 短い日付の書式に渡す BCP 47 の言語タグ
 *
 * 日本語は「2026/10/31」、英語は en-US の「10/31/2026」。
 */
const PLAN_DATE_SHORT_LOCALES: Readonly<Record<SupportedLocale, string>> = {
  ja: "ja-JP",
  en: "en-US",
};

/**
 * 日付を「2026/10/31」の形にする（JST）。表の列幅を取らない
 *
 * 英語は「10/31/2026」。言語に依らず JST の日付で切る（変えるのは表記だけ）。
 *
 * @param date - 表示する日時
 * @param locale - 表示する言語（省略時は日本語）
 */
export function formatPlanDateShort(
  date: Date,
  locale: SupportedLocale = DEFAULT_LOCALE,
): string {
  return new Intl.DateTimeFormat(PLAN_DATE_SHORT_LOCALES[locale], {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: JST_TIME_ZONE,
  }).format(date);
}

/**
 * 日付を「2026年10月31日」の形にする（JST）
 *
 * 英語は「October 31, 2026」（`formatJstDateLong` の英語の形）。
 *
 * @param date - 表示する日時
 * @param locale - 表示する言語（省略時は日本語）
 */
export function formatPlanDate(
  date: Date,
  locale: SupportedLocale = DEFAULT_LOCALE,
): string {
  return formatJstDateLong(date, locale);
}
