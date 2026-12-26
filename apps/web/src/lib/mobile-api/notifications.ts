import "server-only";

import type { NextResponse } from "next/server";
import { z } from "zod";

import type {
  MobileNotification,
  MobileNotificationsReadRequest,
  MobileNotificationsResponse,
  MobileUnreadAnnouncementsResponse,
} from "@mahjong-scoring/features/notifications/mobile-api";
import {
  SUPPORTED_LOCALES,
  supportedLocaleOrDefault,
} from "@mahjong-scoring/features/i18n/locales";

import {
  listUnreadAnnouncementSlugs,
  markAllAnnouncementsRead,
  markAnnouncementRead,
} from "../notifications/announcements";
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationListItem,
} from "../notifications/queries";
import { parsePageParam } from "../pagination";

import { authorizeMobileProfileRequest } from "./auth";
import { parseMobileBody } from "./request";
import { mobileJson, mobileServerError } from "./response";

/**
 * お知らせの slug の長さの上限（`announcements.slug` は varchar(255)）
 */
const ANNOUNCEMENT_SLUG_MAX_LENGTH = 255;

/** 既読化の本文の上限。最長の slug の `{"announcement":"…"}` が収まれば足りる */
const READ_BODY_MAX_BYTES = 512;

const readBodySchema: z.ZodType<MobileNotificationsReadRequest> = z.union([
  z.object({ id: z.uuid() }),
  z.object({ all: z.literal(true) }),
  z.object({
    announcement: z.string().min(1).max(ANNOUNCEMENT_SLUG_MAX_LENGTH),
  }),
  z.object({
    allAnnouncements: z.literal(true),
    locale: z.enum(SUPPORTED_LOCALES).optional(),
  }),
]);

/**
 * 一覧の 1 行を応答の形に写す（日時は ISO 8601）
 *
 * metadata は文面に使う値だけを載せる（プランの名前は文面に出さない）。
 */
function mobileNotificationOf(item: NotificationListItem): MobileNotification {
  const { kind, expiresAt, revokeReason, title, body } = item.metadata;
  return {
    id: item.id,
    type: item.type,
    metadata: {
      ...(kind === undefined ? {} : { kind }),
      ...(expiresAt === undefined ? {} : { expiresAt }),
      ...(revokeReason === undefined ? {} : { revokeReason }),
      ...(title === undefined ? {} : { title }),
      ...(body === undefined ? {} : { body }),
    },
    ...(item.readAt === undefined ? {} : { readAt: item.readAt.toISOString() }),
    createdAt: item.createdAt.toISOString(),
  };
}

/**
 * 通知の一覧の 1 ページと未読数を返す（アプリ向け）
 * 通知一覧API（アプリ向け）
 *
 * web の通知ページと同じ材料（`listNotifications` / `countUnreadNotifications`）・
 * 同じ並び・同じ件数。範囲外のページは最後のページに丸める（web と同じ）。
 * 読み出しの失敗は web と同じく空のページ・未読 0 に倒れる（通知の画面が
 * 落ちるより良い）。ユーザー名を決める前は 409 `usernameRequired`（web も
 * 通知のページを本登録の人にしか開かせない）。
 *
 * お知らせの未読は一覧にも未読数にも入らない（理由は features の契約）。
 */
export async function handleReadNotifications(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileProfileRequest(
    request,
    "readMobileNotifications",
  );
  if (!auth.ok) return auth.response;
  const page = parsePageParam(
    new URL(request.url).searchParams.get("page") ?? undefined,
  );
  try {
    const [{ items, totalPages, currentPage }, unreadCount] = await Promise.all(
      [
        listNotifications(auth.user.id, page),
        countUnreadNotifications(auth.user.id),
      ],
    );
    return mobileJson<MobileNotificationsResponse>({
      items: items.map(mobileNotificationOf),
      page: currentPage,
      totalPages,
      unreadCount,
    });
  } catch (error) {
    return mobileServerError(
      "GET /api/mobile/v1/notifications",
      "読み取りに失敗",
      error,
    );
  }
}

/**
 * まだ読んでいないお知らせの slug を返す（アプリ向け）
 * 未読お知らせAPI（アプリ向け）
 *
 * web のお知らせのタブの点と同じ材料（`listUnreadAnnouncementSlugs`）。言語は
 * お知らせの一覧の API と同じ `?locale=`（未指定・未対応の値は ja）で、その言語の
 * 一覧に並ぶものだけを返す。読み出しの失敗は web と同じく空に倒れる。
 */
export async function handleReadUnreadAnnouncements(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileProfileRequest(
    request,
    "readMobileUnreadAnnouncements",
  );
  if (!auth.ok) return auth.response;
  const locale = supportedLocaleOrDefault(
    new URL(request.url).searchParams.get("locale"),
  );
  return mobileJson<MobileUnreadAnnouncementsResponse>({
    unreadSlugs: await listUnreadAnnouncementSlugs(auth.user.id, locale),
  });
}

/** 要求の種類ごとに、本人の未読を既読にする */
async function markRead(
  userId: string,
  request: MobileNotificationsReadRequest,
): Promise<void> {
  if ("id" in request) {
    await markNotificationRead(userId, request.id);
  } else if ("all" in request) {
    await markAllNotificationsRead(userId);
  } else if ("announcement" in request) {
    await markAnnouncementRead(userId, request.announcement);
  } else {
    await markAllAnnouncementsRead(
      userId,
      supportedLocaleOrDefault(request.locale),
    );
  }
}

/**
 * 通知を既読にする（アプリ向け）
 * 通知既読化API（アプリ向け）
 *
 * 要求の種類は `MobileNotificationsReadRequest`（通知 1 件・あなた宛ての全件・
 * お知らせ 1 件・お知らせの全件）。web の Server Action と同じ本体を呼び、回数制限の
 * 枠（`markNotificationsRead`）も web と共有する。本人の行しか更新しない
 * （クエリ側がユーザー ID で絞る）ので、他人の id を渡されても何も起きない。
 */
export async function handleMarkNotificationsRead(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileProfileRequest(
    request,
    "markNotificationsRead",
  );
  if (!auth.ok) return auth.response;
  const body = await parseMobileBody(
    request,
    readBodySchema,
    READ_BODY_MAX_BYTES,
  );
  if (!body.ok) return body.response;
  try {
    await markRead(auth.user.id, body.data);
    return mobileJson({ success: true });
  } catch (error) {
    return mobileServerError(
      "POST /api/mobile/v1/notifications/read",
      "既読化に失敗",
      error,
    );
  }
}
