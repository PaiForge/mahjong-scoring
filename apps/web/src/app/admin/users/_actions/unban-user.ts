"use server";

import { isUuidShape } from "../../_lib/uuid";
import { eq, sql } from "drizzle-orm";

import type { ActionResult } from "../../../../lib/action-types";
import { db, profiles } from "../../../../lib/db";
import { logExternalError } from "../../../../lib/log-error";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { requireAdminActor } from "../../_lib/auth";
import {
  NO_BAN_DURATION,
  PERMANENT_BAN_DURATION,
  recordModerationAction,
} from "../_lib/moderation";
import { revalidateBanViews } from "../_lib/revalidate";

/**
 * ユーザーの BAN を解除する Server Action。
 *
 * Two-phase unban: Supabase Auth で BAN 解除 → DB トランザクションで
 * profiles.bannedAt を null に + moderationActions INSERT。
 * DB 更新失敗時は Auth 側を re-ban する。
 *
 * ユーザーBAN解除
 */
/** BAN 解除の失敗理由 */
export type UnbanUserError = "unauthorized" | "unbanFailed";

export async function unbanUser(
  targetUserId: string,
): Promise<ActionResult<UnbanUserError>> {
  const admin = await requireAdminActor();
  if ("error" in admin) {
    return admin;
  }
  const { actorId, ipAddress } = admin;
  // uuid の形でない ID を uuid 列と比べると Postgres が投げる
  if (!isUuidShape(targetUserId)) return { error: "unbanFailed" };

  const adminClient = createAdminClient();

  // 元の bannedAt を保存（ロールバック用）
  const [profile] = await db
    .select({ bannedAt: profiles.bannedAt })
    .from(profiles)
    .where(eq(profiles.id, targetUserId))
    .limit(1);

  const originalBannedAt = profile?.bannedAt;

  // Phase 1: Supabase Auth で BAN 解除
  const { error: authError } = await adminClient.auth.admin.updateUserById(
    targetUserId,
    { ban_duration: NO_BAN_DURATION },
  );

  if (authError) {
    logExternalError(
      "unbanUser",
      "failed to unban in Supabase Auth",
      authError,
    );
    return { error: "unbanFailed" };
  }

  // Phase 2: DB トランザクション
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(profiles)
        .set({ bannedAt: sql`NULL` })
        .where(eq(profiles.id, targetUserId));

      await recordModerationAction(tx, {
        actorId,
        action: "unban",
        targetId: targetUserId,
        ipAddress,
      });
    });
  } catch (error: unknown) {
    logExternalError("unbanUser", "failed to record the unban", error);
    // DB 失敗時: Auth 側を re-ban + bannedAt 復元。ここも失敗すると Auth と DB の
    // BAN 状態が食い違ったまま残るので、手で戻せるよう必ず痕跡を残す
    const { error: rollbackError } =
      await adminClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: PERMANENT_BAN_DURATION,
      });
    if (rollbackError) {
      logExternalError(
        "unbanUser",
        `failed to roll back the Auth unban; Auth and DB disagree for ${targetUserId}`,
        rollbackError,
      );
    }
    if (originalBannedAt) {
      try {
        await db
          .update(profiles)
          .set({ bannedAt: originalBannedAt })
          .where(eq(profiles.id, targetUserId));
      } catch (restoreError: unknown) {
        logExternalError(
          "unbanUser",
          `failed to restore bannedAt for ${targetUserId}`,
          restoreError,
        );
      }
    }
    return { error: "unbanFailed" };
  }

  revalidateBanViews();
  return { success: true };
}
