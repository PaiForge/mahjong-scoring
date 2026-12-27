import "server-only";

import { planStatusOf } from "@/lib/billing/plan-status";
import { listPurchases } from "@/lib/billing/purchases";
import { listBenefitGrants } from "@/lib/entitlements/benefit-grants";
import { getActiveBenefits } from "@/lib/entitlements/has-benefit";
import { logExternalError } from "@/lib/log-error";
import {
  planBadgeOf,
  type PlanBadge,
} from "@mahjong-scoring/features/billing/plan-badge";
import {
  hasUnlimitedPractice,
  type PlanBenefit,
} from "@mahjong-scoring/features/billing/plans";
import { jstDayKey } from "@mahjong-scoring/features/jst";
import type { QuotaMenu } from "@mahjong-scoring/features/quota/limits";

import { recordActivityDay } from "../activity-days/record";
import { consumeUserQuota } from "./consume-user-quota";
import {
  failOpenUsage,
  peekUsage,
  quotaAnswer,
  type BeginPracticeQuestionResult,
  type QuotaAudience,
  type QuotaUsage,
} from "@mahjong-scoring/features/quota/answer";
import { readUserQuotaUsage } from "./read-user-quota";

/**
 * ログイン済みユーザーの回数制限 — web の Server Action とアプリ向け API で共有する
 * ログイン済みの回数制限
 *
 * web（`beginPracticeQuestion` / `peekPracticeQuota`）とアプリ（`/api/mobile/v1/
 * practice-quota`）は同じ表（`practice_quota_usage`）・同じ規則・同じ JST の
 * 日付境界で数える。web とアプリで 1 日の枠は 1 つで、片方で使った分はもう片方の
 * 残りから減る。
 *
 * 経路ごとに分かれるのは「販売中か」（`proOnSale`）だけ。web は Stripe の
 * Price ID（`isPlanOnSale("pro")`）、アプリは「App Store か Google Play の
 * どちらかで販売中」（`isAppleIapOnSale() || isGoogleIapOnSale()`）を渡す —
 * 制限を掛ける根拠は「その経路で Pro を買えるか」だから（払う手段が無い
 * ペイウォールを出さない）。アプリは要求の OS を読まずに 2 つのストアをまとめて
 * 判定する。申告した OS で答えが変わると「android と名乗れば数えない」経路が
 * できるため。自分の OS のストアで売っていない端末に払えないペイウォールを
 * 出さないのは、端末が自分の経路の販売中の商品が空ならアプリ向けの回数制限の
 * API を呼ばないことで防ぐ。web とアプリの片方だけ設定した期間は、同じ
 * アカウントの扱いが経路で割れるが、それは受け入れる。
 */

/** 答えの宛先を読む。特典の判定は失敗すると特典なしに倒れる（fail-closed） */
async function readUserAudience(
  userId: string,
  now: Date,
): Promise<QuotaAudience> {
  const benefits = [...(await getActiveBenefits(userId, now))];
  const planBadge = await readPlanBadge(userId, benefits, now);
  return {
    signedIn: true,
    benefits,
    ...(planBadge === undefined ? {} : { planBadge }),
  };
}

/**
 * 回数無制限の帯に添えるラベル（購入 = Pro / 運営からの付与 = VIP）を読む
 * 回数無制限のラベル
 *
 * 回数無制限（`unlimited_practice`）を持つ人にだけ、購入と付与の行を読んで
 * プラン状況（`planStatusOf`）からラベルを導く。購入と付与が重なる人の扱いは
 * マイページの見出しと同じ規則に従う（`planBadgeOf` の TSDoc）。無料の人は
 * 帯を出さないので読まない（回数を数える人に問い合わせを増やさない）。
 *
 * 読み出しに失敗したらラベル無しで返し、画面は Pro の帯に倒す。回数の判定は
 * 特典だけで決まっていて、ラベルは見た目の違いでしかないので、練習を止めない。
 */
async function readPlanBadge(
  userId: string,
  benefits: readonly PlanBenefit[],
  now: Date,
): Promise<PlanBadge | undefined> {
  if (!hasUnlimitedPractice(benefits)) return undefined;
  try {
    const [purchases, grants] = await Promise.all([
      listPurchases(userId),
      listBenefitGrants(userId),
    ]);
    return planBadgeOf(planStatusOf(purchases, grants, now));
  } catch (error) {
    logExternalError(
      "readPlanBadge",
      "failed to load purchases and grants; omitting the plan badge",
      error,
    );
    return undefined;
  }
}

/**
 * ログイン済みユーザーの無料枠を 1 つ消費して、1 問始めてよいかを答える
 * 出題開始（ログイン済み）
 *
 * Pro（`unlimited_practice`）か販売していない間は消費せず無制限で通す。
 * 始めてよいと答えたら、その日の利用として記録する（`recordActivityDay`。回数を
 * 消費しない人の練習は、ここ以外に本人の行を残さない）。
 *
 * @design DB の失敗は許可して通す
 *
 * 特典の判定は失敗すると特典なしに倒れる（fail-closed）が、回数の消費が
 * 失敗したときは許可する。練習が止まる方が、無料枠を 1 問多く使われるより
 * 損が大きい。ログは残す。この非対称は意図したもの。
 *
 * @param proOnSale - 呼び出した経路で Pro を販売しているか
 */
export async function beginUserQuota(
  userId: string,
  menu: QuotaMenu,
  now: Date,
  proOnSale: boolean,
): Promise<BeginPracticeQuestionResult> {
  const audience = await readUserAudience(userId, now);
  const answer = await quotaAnswer(proOnSale, audience, menu, (limit) =>
    consumeOrFailOpen(userId, menu, now, limit),
  );
  if (answer.allowed) recordActivityDay(userId, now);
  return answer;
}

/**
 * ログイン済みユーザーの今日の残りと特典を、消費せずに読む
 * 残数問い合わせ（ログイン済み）
 *
 * {@link beginUserQuota} と同じ形で返すが、何も増やさない。`allowed` は
 * 「次の 1 問を始められるか」（残りが 0 なら false）。DB の失敗はそのまま
 * 投げる（止める・通すの判断が要らない。呼び出し側は直前の表示を保てばよい）。
 *
 * @param proOnSale - 呼び出した経路で Pro を販売しているか
 */
export async function peekUserQuota(
  userId: string,
  menu: QuotaMenu,
  now: Date,
  proOnSale: boolean,
): Promise<BeginPracticeQuestionResult> {
  const audience = await readUserAudience(userId, now);
  return quotaAnswer(proOnSale, audience, menu, async (limit) =>
    peekUsage(limit, await readUserQuotaUsage(userId, menu, jstDayKey(now))),
  );
}

async function consumeOrFailOpen(
  userId: string,
  menu: QuotaMenu,
  now: Date,
  limit: number,
): Promise<QuotaUsage> {
  try {
    return await consumeUserQuota(userId, menu, jstDayKey(now), limit);
  } catch (error) {
    logExternalError(
      "beginUserQuota",
      "failed to consume quota; allowing the question",
      error,
    );
    return failOpenUsage(limit);
  }
}
