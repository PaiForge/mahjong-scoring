import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { buildProfileMap } from "@/app/admin/_lib/log-query-helpers";
import { liveChallengeResult } from "@/lib/db/challenge-results-visibility";
import {
  appUsage,
  benefitGrants,
  challengeResults,
  db,
  lessonCompletions,
  moderationActions,
  profiles,
  purchases,
  userExp,
  userRanks,
  userRoles,
} from "@/lib/db";
import type {
  AppUsage,
  BenefitGrant,
  ModerationAction,
  Profile,
  Purchase,
  UserRank,
} from "@/lib/db";

/** モデレーション履歴の表示件数。全件は監査ログ（`?user=`）で見る */
const MODERATION_HISTORY_LIMIT = 20;

/** 管理画面のユーザー詳細に並べる 1 ユーザー分のデータ */
export interface UserDetail {
  readonly authUser: User;
  /** 無ければ仮登録 */
  readonly profile: Profile | undefined;
  readonly roles: readonly string[];
  readonly ranks: readonly UserRank[];
  readonly totalExp: number;
  readonly challengeCount: number;
  readonly lessonCompletionCount: number;
  /** 新しい順。取り消した行も含む */
  readonly purchases: readonly Purchase[];
  /** 新しい順。取り消した行も含む */
  readonly grants: readonly BenefitGrant[];
  /** このユーザーが対象の操作（新しい順、`MODERATION_HISTORY_LIMIT` 件まで） */
  readonly moderationEntries: readonly ModerationAction[];
  /** 付与者・操作者の表示名を引くためのプロフィール */
  readonly actorProfileMap: Map<string, Profile>;
  /** アプリの利用の記録。無ければ未記録（アプリを使っていないか、記録を始める前だけ） */
  readonly appUsage: AppUsage | undefined;
}

/**
 * 管理画面のユーザー詳細に必要なものを 1 ユーザー分まとめて取得する
 * ユーザー詳細取得
 *
 * 認証ユーザーが無ければ null（ページは `notFound()` にする）。「無い」と
 * 言えるのは、ID が UUID の形でない（auth-js が問い合わせる前に例外を投げる）
 * ときと、認証サーバーが 404 と答えたときだけ。それ以外の失敗（届かない・
 * 権限・障害）は投げる — null にすると、障害中に実在するユーザーが
 * 「見つかりません」に見える。
 * 購入と付与は、マイページ用の `listPurchases` / `listBenefitGrants` を通さず
 * ここで引く（以前はあちらが失敗を空配列に潰していた。いまは投げるが、管理画面は
 * 取り消した人の名前など別の列も要るので、問い合わせは分けたまま）。
 */
export async function fetchUserDetail(
  adminClient: SupabaseClient,
  id: string,
): Promise<UserDetail | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await adminClient.auth.admin.getUserById(id);
  if (error) {
    if (error.status === 404) return null;
    throw new Error(`Failed to fetch user ${id}: ${error.message}`, {
      cause: error,
    });
  }
  if (!data.user) return null;

  const [
    [profile],
    roleRows,
    ranks,
    [expRow],
    [challengeRow],
    [lessonRow],
    purchaseRows,
    grantRows,
    moderationEntries,
    [appUsageRow],
  ] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.id, id)).limit(1),
    db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, id)),
    db
      .select()
      .from(userRanks)
      .where(eq(userRanks.userId, id))
      .orderBy(desc(userRanks.grantedAt)),
    db
      .select({ totalExp: userExp.totalExp })
      .from(userExp)
      .where(eq(userExp.userId, id)),
    db
      .select({ value: count() })
      .from(challengeResults)
      .where(and(eq(challengeResults.userId, id), liveChallengeResult())),
    db
      .select({ value: count() })
      .from(lessonCompletions)
      .where(eq(lessonCompletions.userId, id)),
    db
      .select()
      .from(purchases)
      .where(eq(purchases.userId, id))
      .orderBy(desc(purchases.createdAt)),
    db
      .select()
      .from(benefitGrants)
      .where(eq(benefitGrants.userId, id))
      .orderBy(desc(benefitGrants.createdAt)),
    db
      .select()
      .from(moderationActions)
      .where(
        and(
          eq(moderationActions.targetType, "user"),
          eq(moderationActions.targetId, id),
        ),
      )
      .orderBy(desc(moderationActions.createdAt))
      .limit(MODERATION_HISTORY_LIMIT),
    db.select().from(appUsage).where(eq(appUsage.userId, id)).limit(1),
  ]);

  const actorProfileMap = await buildProfileMap([
    ...new Set([
      ...grantRows.map((g) => g.grantedBy),
      ...moderationEntries.map((m) => m.actorId),
    ]),
  ]);

  return {
    authUser: data.user,
    profile,
    roles: roleRows.map((r) => r.role),
    ranks,
    totalExp: expRow?.totalExp ?? 0,
    challengeCount: challengeRow?.value ?? 0,
    lessonCompletionCount: lessonRow?.value ?? 0,
    purchases: purchaseRows,
    grants: grantRows,
    moderationEntries,
    actorProfileMap,
    appUsage: appUsageRow,
  };
}
