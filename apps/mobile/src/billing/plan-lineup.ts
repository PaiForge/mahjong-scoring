import type {
  MobilePlanOffer,
  MobilePlanResponse,
} from "@mahjong-scoring/features/billing/mobile-api";

/**
 * アプリで並べる売り方の組み合わせ
 * 売り方の並び
 *
 * - `both` — 30 日パスと買い切り。販売していない（`offers` が空）ときもこれに倒す
 *   （文言は従来どおり両方を前提にしたもの）
 * - `lifetimeOnly` — 買い切りだけ。サーバーはパスの Product ID を任意にしており
 *   （web の `lib/billing/apple/env.ts`）、外すとアプリには買い切りだけが届く
 */
export type PlanLineup = "both" | "lifetimeOnly";

/**
 * 販売中の商品から、プラン画面の文言をどちらの並びで出すかを決める
 * 売り方の並び判定
 *
 * 「どちらも同じ Pro 機能」「30 日パスは…」のような 2 商品を前提にした文言を、
 * 買い切りしか売っていない間に出さないため。パスがあれば `both`。
 */
export function planLineupOf(offers: readonly MobilePlanOffer[]): PlanLineup {
  if (offers.length === 0) return "both";
  return offers.some(({ key }) => key === "pass") ? "both" : "lifetimeOnly";
}

/** 購入に関わる節のうち、プラン画面に出すもの */
export interface PlanPurchaseSections {
  /**
   * 「プランを選ぶ」の中身。`buy` は商品と購入ボタン、`blocked` は買えない旨の
   * 1 文、`hidden` は節ごと出さない
   */
  readonly offers: "buy" | "blocked" | "hidden";
  /** 「ご購入前に」 */
  readonly notes: boolean;
  /** 「購入を復元」 */
  readonly restore: boolean;
}

/**
 * 購入に関わる節の出し分け
 * 購入の節の出し分け
 *
 * Pro が有効な間（パス・買い切り・運営からの付与）は、買う物も取り戻す物も無いので
 * どれも出さない。通知やマイページから来た人が見たいのは状態と履歴だけで、期限が
 * 切れて無料に戻ればまた出る。
 *
 * 無料なのに買えない人（開始待ちの購入がある、または状態の値がこの版のアプリの
 * 知らないもので `free` に倒れた）には、買えない理由と復元を残す。
 */
export function planPurchaseSectionsOf({
  status,
  canPurchase,
  offers,
}: Pick<
  MobilePlanResponse,
  "status" | "canPurchase" | "offers"
>): PlanPurchaseSections {
  if (status.kind !== "free")
    return { offers: "hidden", notes: false, restore: false };
  if (offers.length === 0)
    return { offers: "hidden", notes: false, restore: true };
  return canPurchase
    ? { offers: "buy", notes: true, restore: true }
    : { offers: "blocked", notes: false, restore: true };
}

/**
 * 「ご購入前に」の項目（辞書 `mobilePlan.notes` のキー）を並びに応じて返す
 * 購入前の注意の項目
 *
 * 買い切りだけのときはパスの項目を落とし、自動更新の項目を買い切りだけの文言にする。
 */
export function planNoteKeysOf(lineup: PlanLineup) {
  return lineup === "lifetimeOnly"
    ? ([
        "noAutoRenewLifetimeOnly",
        "snapshot",
        "noRefund",
        "deletion",
        "appleBilling",
      ] as const)
    : ([
        "noAutoRenew",
        "pass",
        "snapshot",
        "noRefund",
        "deletion",
        "appleBilling",
      ] as const);
}
