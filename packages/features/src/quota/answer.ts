import type { PlanBadge } from "../billing/plan-badge";
import { hasUnlimitedPractice, type PlanBenefit } from "../billing/plans";
import { PRACTICE_QUOTA_LIMITS, type QuotaMenu } from "./limits";

/**
 * 練習の無料枠 — 「1 問始めてよいか」の答えを組み立てる規則
 * 出題許可の規則
 *
 * 出題開始（`beginPracticeQuestion`）と残数問い合わせ（`peekPracticeQuota`）が
 * 同じ規則で答えるための純粋な関数を集める。両者が食い違うと、残数の表示と
 * 実際に始められるかがずれる。DB・cookie・端末の保存・特典の読み出しと、
 * 失敗したときに止めるか通すかの判断は呼び出し側（web の Server Action・
 * アプリ向け API・アプリのゲートとゲストの数え方）が持つ。
 *
 * web とアプリの両方が同じ規則で答えるため features に置く。このモジュールは純粋。
 */

/**
 * 1 問始めてよいかの答え
 * 出題許可
 *
 * - `allowed` — 問題を生成してよいか。false なら生成せずペイウォールを出す
 * - `remaining` — 今日の残り（この 1 問を含めず）。Pro は `"unlimited"`
 * - `limit` — 1 日の上限。文言「1 日 n 問」に使う。Pro は `"unlimited"`
 * - `signedIn` — ログインしているか。未ログインのペイウォールは先にログインを勧める
 * - `benefits` — 保有する特典。拡張機能の出し分けに使う
 * - `planBadge` — Pro の出どころのラベル（購入 = `pro` / 運営からの付与 = `vip`。
 *   `planBadgeOf`）。回数無制限の帯に添える。Pro でない・判定できなかったときは無く、
 *   画面は Pro の帯に倒す（特典の中身は同じで、ラベルだけが分かれるため）
 *
 * `interface` ではなく `type` なのは `ActionResult` の `Record<string, unknown>`
 * 制約を満たすため（interface は暗黙のインデックスシグネチャを持たない）。
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- ActionResult の Record<string, unknown> 制約を満たすため（interface は暗黙のインデックスシグネチャを持たない）
export type BeginPracticeQuestionResult = {
  readonly allowed: boolean;
  readonly remaining: number | "unlimited";
  readonly limit: number | "unlimited";
  readonly signedIn: boolean;
  readonly benefits: readonly PlanBenefit[];
  readonly planBadge?: PlanBadge;
};

/** 答えの宛先。未ログインは特典もラベルも持たない */
export interface QuotaAudience {
  readonly signedIn: boolean;
  readonly benefits: readonly PlanBenefit[];
  readonly planBadge?: PlanBadge;
}

/** 宛先のラベルを答えへ写す。無ければ項目ごと持たない */
function planBadgeField(
  audience: QuotaAudience,
): Pick<BeginPracticeQuestionResult, "planBadge"> {
  return audience.planBadge === undefined
    ? {}
    : { planBadge: audience.planBadge };
}

/**
 * 回数を数えずに無制限で通すか
 *
 * Pro（`unlimited_practice`）を持つか、Pro を販売していない間（払う手段が
 * 無いペイウォールを出さないため）は無制限。
 */
export function isUnlimited(
  proOnSale: boolean,
  benefits: readonly PlanBenefit[],
): boolean {
  return !proOnSale || hasUnlimitedPractice(benefits);
}

/** 無制限の答え。特典は本物の判定どおり返す（拡張機能の出し分けは販売の有無と無関係） */
export function unlimitedAnswer(
  audience: QuotaAudience,
): BeginPracticeQuestionResult {
  return {
    allowed: true,
    remaining: "unlimited",
    limit: "unlimited",
    signedIn: audience.signedIn,
    benefits: audience.benefits,
    ...planBadgeField(audience),
  };
}

/** 回数の判定結果。`limitedAnswer` に渡して答えにする */
export interface QuotaUsage {
  readonly allowed: boolean;
  readonly remaining: number;
}

/**
 * 消費せずに見たときの判定
 *
 * `allowed` は「次の 1 問を始められるか」、`remaining` は今日の残り。
 *
 * @param used - 今日すでに始めた問題数
 */
export function peekUsage(limit: number, used: number): QuotaUsage {
  const remaining = Math.max(0, limit - used);
  return { allowed: remaining > 0, remaining };
}

/**
 * 1 問消費したときの判定
 *
 * 上限に達していれば消費せず不許可。許可したときの `remaining` は
 * この 1 問を含めない残り。ログイン済みの消費は並行リクエストで上限を
 * 超えないよう SQL の 1 文で同じ規則を行う（`consumeUserQuota`）ため、
 * これを使うのは端末側で数える未ログイン（web の cookie・アプリの端末の保存）だけ。
 *
 * @param used - 消費前に今日すでに始めた問題数
 */
export function consumeUsage(limit: number, used: number): QuotaUsage {
  if (used >= limit) return { allowed: false, remaining: 0 };
  return { allowed: true, remaining: limit - (used + 1) };
}

/**
 * 判定できなかったときに許可して通す判定（fail-open）
 *
 * 回数を数えられない（DB の失敗・cookie の署名鍵が無い）ときに使う。
 * 練習が止まる方が、無料枠を 1 問多く使われるより損が大きい。残りは
 * 上限そのものとして見せる。
 */
export function failOpenUsage(limit: number): QuotaUsage {
  return { allowed: true, remaining: limit };
}

/** 宛先に掛かる 1 日の上限。ログイン済みと未ログインで別の値を持つ */
export function dailyLimit(menu: QuotaMenu, audience: QuotaAudience): number {
  const limits = PRACTICE_QUOTA_LIMITS[menu];
  return audience.signedIn ? limits.signedIn : limits.anonymous;
}

/** 回数を数える答え */
export function limitedAnswer(
  audience: QuotaAudience,
  limit: number,
  usage: QuotaUsage,
): BeginPracticeQuestionResult {
  return {
    allowed: usage.allowed,
    remaining: usage.remaining,
    limit,
    signedIn: audience.signedIn,
    benefits: audience.benefits,
    ...planBadgeField(audience),
  };
}

/**
 * 宛先と販売の有無から「1 問始めてよいか」の答えを組み立てる
 * 出題許可の答え
 *
 * 無制限（{@link isUnlimited}）なら数えずに通し、そうでなければ宛先の
 * 1 日の上限（{@link dailyLimit}）を引いて、その上限での判定を
 * `usageOf` に聞く。出題開始と残数問い合わせ、ログイン済みと未ログインの
 * 4 つの経路が同じ順で答えるための入口。数え方（DB・cookie）と失敗したときに
 * 止めるか通すかは `usageOf` が持つ。
 *
 * @param proOnSale - 呼び出した経路で Pro を販売しているか
 * @param usageOf - 上限を受けて回数を判定する（消費する・見るだけ・fail-open）
 */
export async function quotaAnswer(
  proOnSale: boolean,
  audience: QuotaAudience,
  menu: QuotaMenu,
  usageOf: (limit: number) => Promise<QuotaUsage>,
): Promise<BeginPracticeQuestionResult> {
  if (isUnlimited(proOnSale, audience.benefits))
    return unlimitedAnswer(audience);
  const limit = dailyLimit(menu, audience);
  return limitedAnswer(audience, limit, await usageOf(limit));
}
