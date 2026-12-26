import { useCallback } from "react";

import { usePullToRefresh } from "../components/screen-refresh";
import { useAppLocale } from "../lib/use-app-locale";
import { useFocusRead } from "../lib/use-focus-read";
import { fetchUnreadAnnouncements } from "./notifications-api";
import { publishUnreadAnnouncements } from "./unread-announcements";

/**
 * まだ読んでいないお知らせを読み、ストアに載せる
 * 未読お知らせの読み込み
 *
 * 未読の印を出す画面（ホーム・マイページ・通知）が使う。画面が前面に戻るたびと、
 * 引っ張って更新で読み直す。値は `useUnreadAnnouncements` で受け取る。
 *
 * 読めなかったときは前の値のまま何も伝えない — 印が古いだけで、お知らせの一覧は
 * 別に読める。ユーザー名を決めていない人には API が 409 を返し、印は出ない。
 */
export function useReadUnreadAnnouncements(userId: string): void {
  const locale = useAppLocale();
  const { reload } = useFocusRead(
    useCallback(async () => {
      const result = await fetchUnreadAnnouncements(userId, locale);
      if (!("error" in result))
        publishUnreadAnnouncements(userId, result.unreadSlugs);
      return result;
    }, [userId, locale]),
  );
  usePullToRefresh(reload);
}
