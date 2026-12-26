"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-types";
import {
  guardUserAction,
  type UserActionGuardErrorCode,
} from "@/lib/action-guard";
import { logExternalError } from "@/lib/log-error";
import { markAllAnnouncementsRead } from "@/lib/notifications/announcements";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/queries";
import {
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";
import {
  NOTIFICATION_TABS,
  type NotificationTab,
} from "@mahjong-scoring/features/notifications/tabs";

/** 既読化の失敗理由 */
export type MarkReadError =
  UserActionGuardErrorCode | "invalidId" | "invalidTab" | "markFailed";

/**
 * 通知 1 件を既読にする Server Action
 * 通知既読化
 *
 * 通知の行を押したときに呼ぶ。本人の行しか更新しない（クエリ側が
 * ユーザー ID で絞る）ので、他人の id を渡されても何も起きない。
 *
 * @param notificationId - 通知の id。クライアントの入力なので UUID に絞る
 */
export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult<MarkReadError>> {
  const id = z.string().uuid().safeParse(notificationId);
  if (!id.success) return { error: "invalidId" };

  const guard = await guardUserAction("markNotificationsRead");
  if ("error" in guard) return guard;

  try {
    await markNotificationRead(guard.user.id, id.data);
  } catch (error) {
    logExternalError(
      "markNotificationRead",
      "failed to mark notification read",
      error,
    );
    return { error: "markFailed" };
  }
  return { success: true };
}

/**
 * 表示中のタブの未読をすべて既読にする Server Action
 * 全通知既読化
 *
 * @param tab - 表示中のタブ。もう一方のタブの未読には触らない
 * @param locale - ページの言語。「お知らせ」はその言語の一覧に並ぶ分だけを消す
 */
export async function markAllNotificationsReadAction(
  tab: NotificationTab,
  locale: SupportedLocale,
): Promise<ActionResult<MarkReadError>> {
  // Server Action は外から任意の値で呼べるので、型を信じずに確かめる
  const target = z
    .object({
      tab: z.enum(NOTIFICATION_TABS),
      locale: z.enum(SUPPORTED_LOCALES),
    })
    .safeParse({ tab, locale });
  if (!target.success) return { error: "invalidTab" };

  const guard = await guardUserAction("markNotificationsRead");
  if ("error" in guard) return guard;

  try {
    if (target.data.tab === "announcements") {
      await markAllAnnouncementsRead(guard.user.id, target.data.locale);
    } else {
      await markAllNotificationsRead(guard.user.id);
    }
  } catch (error) {
    logExternalError(
      "markAllNotificationsRead",
      "failed to mark all notifications read",
      error,
    );
    return { error: "markFailed" };
  }
  return { success: true };
}
