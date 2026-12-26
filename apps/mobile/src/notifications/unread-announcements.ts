import { useSyncExternalStore } from "react";

/**
 * まだ読んでいないお知らせ（ホームのアバターのバッジ・マイページの「通知」の行・
 * 通知の画面の「お知らせ」の材料）
 * 未読お知らせのストア
 *
 * 「あなた宛て」の未読（`unread-notifications.ts`）とは別の API から読むので、
 * ストアも分ける。件数を足すのは出す側（`use-unread-total.ts`）。
 *
 * お知らせを開いた端末では、既読化の通信を待たずに印を消す。戻った画面の読み直しが
 * 既読化より先に着くとサーバーはまだ未読と答えるので、この端末で開いた slug を
 * 覚えておき、応答から除く。
 */
interface UnreadAnnouncements {
  /** この値を読んだユーザー。別のユーザーの値を出さないために持つ */
  readonly userId: string;
  readonly slugs: readonly string[];
}

/** まだ読んでいない・別のユーザーの値しか無いときに返す空の並び（参照を変えない） */
const NONE: readonly string[] = [];

let current: UnreadAnnouncements | undefined;
/** この端末で既読にしたお知らせの slug（ユーザーごと。読み直しの追い越し対策） */
const readLocallyByUser = new Map<string, Set<string>>();
const listeners = new Set<() => void>();

function publish(next: UnreadAnnouncements): void {
  current = next;
  for (const listener of listeners) listener();
}

function readLocallyOf(userId: string): Set<string> {
  let slugs = readLocallyByUser.get(userId);
  if (slugs === undefined) {
    slugs = new Set();
    readLocallyByUser.set(userId, slugs);
  }
  return slugs;
}

/**
 * サーバーから読んだ未読のお知らせを載せる
 * 未読お知らせの反映
 *
 * サーバーが未読に数えなくなった slug は、端末の「既読にした」から外す
 * （もう追い越しは起きない）。
 */
export function publishUnreadAnnouncements(
  userId: string,
  slugs: readonly string[],
): void {
  const readLocally = readLocallyOf(userId);
  for (const slug of [...readLocally]) {
    if (!slugs.includes(slug)) readLocally.delete(slug);
  }
  publish({ userId, slugs: slugs.filter((slug) => !readLocally.has(slug)) });
}

/**
 * この端末で 1 件を既読にしたことを載せる（既読化の通信の前に呼ぶ）
 * お知らせ既読の反映
 */
export function noteAnnouncementRead(userId: string, slug: string): void {
  readLocallyOf(userId).add(slug);
  const slugs = getUnreadAnnouncements(userId);
  if (slugs.includes(slug)) {
    publish({ userId, slugs: slugs.filter((unread) => unread !== slug) });
  }
}

/**
 * 1 件の既読化がサーバーに届かなかったことを載せる
 * お知らせ既読の取り消し
 *
 * 次に読み直したときにサーバーの答えどおり未読へ戻す。その場では戻さない — いま
 * 読んでいるお知らせの印を点け直しても、利用者にできることが無い。
 */
export function forgetAnnouncementRead(userId: string, slug: string): void {
  readLocallyOf(userId).delete(slug);
}

/**
 * すべて既読にしたことを載せる（サーバーが成功を返した後に呼ぶ）
 * お知らせ全件既読の反映
 */
export function noteAllAnnouncementsRead(userId: string): void {
  const readLocally = readLocallyOf(userId);
  for (const slug of getUnreadAnnouncements(userId)) readLocally.add(slug);
  publish({ userId, slugs: NONE });
}

/**
 * 指定したユーザーの、まだ読んでいないお知らせの slug（いまの値）
 * 未読お知らせの取得
 *
 * まだ読めていないときは空（印を出さないだけで、一覧は読める）。
 */
export function getUnreadAnnouncements(
  userId: string | undefined,
): readonly string[] {
  return userId !== undefined && current?.userId === userId
    ? current.slugs
    : NONE;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 指定したユーザーの、まだ読んでいないお知らせの slug を購読する
 * 未読お知らせの購読
 */
export function useUnreadAnnouncements(
  userId: string | undefined,
): readonly string[] {
  return useSyncExternalStore(subscribe, () => getUnreadAnnouncements(userId));
}
