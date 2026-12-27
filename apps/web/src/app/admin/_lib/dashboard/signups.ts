import "server-only";

import type { User } from "@supabase/supabase-js";
import { asc, inArray } from "drizzle-orm";

import { db, profiles, termsAcceptances } from "@/lib/db";
import { jstDayKey } from "@mahjong-scoring/features/jst";

import {
  type SignupMethod,
  type SignupPlatform,
  type SignupProgress,
  signupMethodOf,
  signupPlatformOf,
  signupProgressOf,
} from "./signup-buckets";

/** 登録したアカウント 1 つと、その区分 */
export interface Signup {
  readonly userId: string;
  /** 登録した日（YYYY-MM-DD、JST） */
  readonly date: string;
  readonly progress: SignupProgress;
  readonly method: SignupMethod;
  /**
   * 登録した場所。登録を終えていない人は undefined — 場所はユーザー名の登録で
   * 記録するので、「記録なし」に混ぜると記録を始める前の会員と区別が付かない
   */
  readonly platform: SignupPlatform | undefined;
  /** 退会したか（プロフィールは匿名化して残り、認証ユーザーは論理削除される） */
  readonly withdrawn: boolean;
}

/** 登録した日（JST） */
export function signupDateOf(user: Pick<User, "created_at">): string {
  return jstDayKey(new Date(user.created_at));
}

/**
 * 認証ユーザーを、登録の進み具合・方法・場所で分ける
 * 登録の内訳
 *
 * どれも登録した時点ではなく今の状態。後から登録を終えた人は「登録完了」へ移る。
 *
 * @design 登録した場所は、最も古い規約の同意から読む
 * 登録の場所だけを持つ列は無い。ユーザー名の登録が規約の同意を場所付きで書くので、
 * それを読む。改定後の同意は登録とは別の場所でありうるため、最も古い 1 行だけを見る。
 * 記録を始める前の会員の行は `deemed` で場所を持たず、退会した人の行は消えている。
 * どちらも「記録なし」になる。
 */
export async function describeSignups(
  users: readonly User[],
): Promise<readonly Signup[]> {
  if (users.length === 0) return [];
  const ids = users.map((user) => user.id);
  const t = termsAcceptances;
  const [profileRows, platformRows] = await Promise.all([
    db
      .select({ id: profiles.id, deletedAt: profiles.deletedAt })
      .from(profiles)
      .where(inArray(profiles.id, ids)),
    db
      .selectDistinctOn([t.userId], { userId: t.userId, platform: t.platform })
      .from(t)
      .where(inArray(t.userId, ids))
      .orderBy(asc(t.userId), asc(t.createdAt)),
  ]);
  const profileById = new Map(profileRows.map((row) => [row.id, row]));
  const platformById = new Map(
    platformRows.map((row) => [row.userId, row.platform]),
  );

  return users.map((user) => {
    const profile = profileById.get(user.id);
    return {
      userId: user.id,
      date: signupDateOf(user),
      progress: signupProgressOf(user, profile !== undefined),
      method: signupMethodOf(user),
      platform:
        profile === undefined
          ? undefined
          : signupPlatformOf(platformById.get(user.id)),
      withdrawn: profile?.deletedAt != null || user.deleted_at != null,
    };
  });
}
