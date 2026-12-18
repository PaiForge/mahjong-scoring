"use server";

import { isUniqueViolation } from "@/lib/db/extract-pg-error-code";
import type { ActionResult } from "@/lib/action-types";
import { announcements, db } from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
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
  validateAnnouncement,
} from "../_lib/validation";

/** お知らせ作成の失敗理由 */
export type CreateAnnouncementError =
  | AnnouncementValidationError
  | "unauthorized"
  | "errorSaveFailed"
  | "errorDuplicate";

/**
 * お知らせを作成する
 * お知らせ作成
 *
 * 行の INSERT と監査ログ（作った行の値を `after` に）を 1 つのトランザクションで書く。
 * slug とロケールの重複は `errorDuplicate`、それ以外の DB の失敗はログに残して
 * `errorSaveFailed` を返す（例外を Server Action の外へ投げると、フォームの
 * startTransition から画面全体の error boundary に落ちる）。
 */
export async function createAnnouncement(
  data: AnnouncementInput,
): Promise<ActionResult<CreateAnnouncementError, { id: string }>> {
  const admin = await requireAdminActor();
  if ("error" in admin) {
    return admin;
  }

  // 型どおりの形でない要求は、項目の検査にも DB にも渡さない
  const input = parseAnnouncementInput(data);
  if (!input) return { error: "errorSaveFailed" };
  const validationError = validateAnnouncement(input);
  if (validationError) {
    return { error: validationError };
  }

  const now = new Date();

  let inserted: { id: string };
  try {
    inserted = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(announcements)
        // 新規作成なので、引き継ぐピン留め時刻は無い
        .values(toAnnouncementRow(input, { now, currentPinnedAt: null }))
        .returning();
      await recordContentAction(tx, {
        actorId: admin.actorId,
        action: ContentActionKind.CreateAnnouncement,
        target: { type: ContentActionTargetType.Announcement, key: row.id },
        ipAddress: admin.ipAddress,
        metadata: { after: row },
      });
      return row;
    });
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { error: "errorDuplicate" };
    }
    logExternalError(
      "createAnnouncement",
      "failed to create announcement",
      err,
    );
    return { error: "errorSaveFailed" };
  }

  revalidateAnnouncementPaths(input.slug);

  return { success: true, id: inserted.id };
}
