"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-types";
import {
  guardUserAction,
  type UserActionGuardErrorCode,
} from "@/lib/action-guard";
import { ANNOUNCEMENT_SLUG_MAX_LENGTH } from "@/lib/announcements/slug";
import { logExternalError } from "@/lib/log-error";
import { markAnnouncementRead } from "@/lib/notifications/announcements";

/** お知らせの既読化の失敗理由 */
export type MarkAnnouncementReadError =
  UserActionGuardErrorCode | "invalidSlug" | "markFailed";

/**
 * お知らせ 1 件を既読にする Server Action
 * お知らせ既読化
 *
 * 詳細ページを開いたときに呼ぶ。本人の未読しか更新しないので、存在しない slug や
 * 未読の付いていないお知らせを渡されても何も起きない。
 *
 * @param slug - お知らせの slug。クライアントの入力なので長さを絞る
 * @returns `marked` は、未読だったものを既読にしたか（ベルの件数を取り直す合図）
 */
export async function markAnnouncementReadAction(
  slug: string,
): Promise<ActionResult<MarkAnnouncementReadError, { marked: boolean }>> {
  const parsed = z
    .string()
    .min(1)
    .max(ANNOUNCEMENT_SLUG_MAX_LENGTH)
    .safeParse(slug);
  if (!parsed.success) return { error: "invalidSlug" };

  const guard = await guardUserAction("markNotificationsRead");
  if ("error" in guard) return guard;

  try {
    const marked = await markAnnouncementRead(guard.user.id, parsed.data);
    return { success: true, marked };
  } catch (error) {
    logExternalError(
      "markAnnouncementRead",
      "failed to mark announcement read",
      error,
    );
    return { error: "markFailed" };
  }
}
