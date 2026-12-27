"use server";

import { isUuidShape } from "@/app/admin/_lib/uuid";
import { eq } from "drizzle-orm";

import { isUniqueViolation } from "@/lib/db/extract-pg-error-code";
import type { ActionResult } from "@/lib/action-types";
import { announcements, db } from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
import { notifyMembersOnce } from "@/lib/notifications/announcements";
import { requireAdminActor } from "@/app/admin/_lib/auth";
import {
  ContentActionKind,
  ContentActionTargetType,
  recordContentAction,
} from "@/app/admin/_lib/content-action";

import {
  revalidateAnnouncementPaths,
  toAnnouncementRow,
} from "../_lib/announcement-row";
import {
  type AnnouncementInput,
  type AnnouncementValidationError,
  parseAnnouncementInput,
  shouldNotifyMembers,
  validateAnnouncement,
} from "../_lib/validation";

/** お知らせ更新の失敗理由 */
export type UpdateAnnouncementError =
  | AnnouncementValidationError
  | "unauthorized"
  | "errorSaveFailed"
  | "errorNotFound"
  | "errorDuplicate";

/**
 * お知らせを更新する
 * お知らせ更新
 *
 * 更新前の行を押さえて読み、UPDATE・会員への未読の配布（フォームで求めたとき。
 * 作成と同じ）・監査ログ（更新前後の行を `before` / `after` に）を 1 つの
 * トランザクションで書く。本文の差分は残さず行ごと残す
 * — 件数が少なく、差分は隣の記録と見比べれば出せる。
 *
 * 失敗の扱いは作成（`createAnnouncement`）と同じ: 重複は `errorDuplicate`、
 * それ以外の DB の失敗はログに残して `errorSaveFailed`。
 */
export async function updateAnnouncement(
  id: string,
  data: AnnouncementInput,
): Promise<ActionResult<UpdateAnnouncementError, { id: string }>> {
  const admin = await requireAdminActor();
  if ("error" in admin) {
    return admin;
  }

  // uuid の形でない ID を uuid 列と比べると Postgres が投げる
  if (!isUuidShape(id)) return { error: "errorNotFound" };
  // 型どおりの形でない要求は、項目の検査にも DB にも渡さない
  const input = parseAnnouncementInput(data);
  if (!input) return { error: "errorSaveFailed" };
  const validationError = validateAnnouncement(input);
  if (validationError) {
    return { error: validationError };
  }

  // 行の各時刻（ピン留め・更新）を1つの「今」から揃える
  const now = new Date();

  let found: boolean;
  try {
    found = await db.transaction(async (tx) => {
      // pinnedAt も引く。ピン留めが続いている行の時刻を動かさないために要る
      const [before] = await tx
        .select()
        .from(announcements)
        .where(eq(announcements.id, id))
        .for("update");
      if (!before) return false;

      const [after] = await tx
        .update(announcements)
        .set({
          ...toAnnouncementRow(input, {
            now,
            currentPinnedAt: before.pinnedAt,
          }),
          updatedAt: now,
        })
        .where(eq(announcements.id, id))
        .returning();
      const notifiedMembers = shouldNotifyMembers(input)
        ? await notifyMembersOnce(tx, after)
        : undefined;
      await recordContentAction(tx, {
        actorId: admin.actorId,
        action: ContentActionKind.UpdateAnnouncement,
        target: { type: ContentActionTargetType.Announcement, key: id },
        ipAddress: admin.ipAddress,
        metadata: {
          before,
          after,
          ...(notifiedMembers !== undefined && { notifiedMembers }),
        },
      });
      return true;
    });
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { error: "errorDuplicate" };
    }
    logExternalError(
      "updateAnnouncement",
      "failed to update announcement",
      err,
    );
    return { error: "errorSaveFailed" };
  }
  if (!found) {
    return { error: "errorNotFound" };
  }

  revalidateAnnouncementPaths(input.slug);

  return { success: true, id };
}
