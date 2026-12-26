import {
  MOBILE_NOTIFICATIONS_READ_API_PATH,
  mobileNotificationsApiUrl,
  mobileUnreadAnnouncementsApiUrl,
  parseMobileNotificationsResponse,
  parseMobileUnreadAnnouncementsResponse,
  type MobileNotificationsReadRequest,
  type MobileNotificationsResponse,
  type MobileUnreadAnnouncementsResponse,
} from "@mahjong-scoring/features/notifications/mobile-api";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";

import { callMobileApi, type ApiFailure } from "../auth/api-client";
import { readMobileApi } from "../auth/request-mobile-api";
import {
  mypageFailureOf,
  type MypageApiFailure,
  type MypageApiResult,
} from "../mypage/mypage-api";

/**
 * 通知の一覧の 1 ページと未読数を読む
 * 通知一覧取得
 *
 * 読んでいる間に別のユーザーへ切り替わったら送らない（`asUser`）。
 *
 * @param page - 1 始まりのページ番号
 */
export function fetchNotifications(
  userId: string,
  page: number,
): Promise<MypageApiResult<MobileNotificationsResponse>> {
  return readMobileApi(
    mobileNotificationsApiUrl(page),
    { asUser: userId },
    parseMobileNotificationsResponse,
    mypageFailureOf,
  );
}

/**
 * まだ読んでいないお知らせの slug を読む
 * 未読お知らせ取得
 *
 * お知らせの一覧（公開の記事。`announcements-api.ts`）とは別に、本人の名義で読む。
 *
 * @param locale - アプリの言語（`useAppLocale()`）。その言語の一覧に並ぶものだけが返る
 */
export function fetchUnreadAnnouncements(
  userId: string,
  locale: SupportedLocale,
): Promise<MypageApiResult<MobileUnreadAnnouncementsResponse>> {
  return readMobileApi(
    mobileUnreadAnnouncementsApiUrl(locale),
    { asUser: userId },
    parseMobileUnreadAnnouncementsResponse,
    mypageFailureOf,
  );
}

/**
 * 通知・お知らせを既読にする（1 件か、未読のすべて）
 * 通知既読化
 *
 * 既読にしたユーザーの名義でだけ送る（`asUser`）。
 */
export async function markNotificationsRead(
  userId: string,
  request: MobileNotificationsReadRequest,
): Promise<
  { readonly success: true } | { readonly error: MypageApiFailure | ApiFailure }
> {
  const response = await callMobileApi(MOBILE_NOTIFICATIONS_READ_API_PATH, {
    method: "POST",
    body: request,
    asUser: userId,
  });
  if (typeof response === "string") return { error: response };
  if (!response.ok) return { error: await mypageFailureOf(response) };
  return { success: true };
}
