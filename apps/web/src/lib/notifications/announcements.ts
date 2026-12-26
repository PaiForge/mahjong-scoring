import { and, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import "server-only";

import { listedAnnouncementSlugsFor } from "@/lib/announcements/locale-queries";
import {
  accountDeletions,
  announcements,
  db,
  notifications,
  profiles,
  type TransactionClient,
} from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";

import {
  ANNOUNCEMENT_NOTIFICATION_TYPE,
  NotificationTargetType,
} from "./types";

/**
 * 運営からのお知らせの未読
 * お知らせの未読
 *
 * 会員がまだ読んでいないお知らせに印を付ける。ヘッダーのベルの件数・通知ページの
 * 「お知らせ」タブの点・行の点が、すべてここを読む。
 *
 * @design 通知の行を「まだ読んでいない」の記録に使う
 *
 * 会員がそのお知らせの未読の通知（`notifications.type = 'announcement'`）を持つ間
 * だけ未読にする。行は、管理画面で「会員の通知に未読として表示する」を入れて
 * 公開状態で保存したときに、その時点の会員全員へ 1 件ずつ作る
 * （{@link notifyMembersOnce}）。行の無い会員には既読と同じに見える。
 *
 * 採らなかった案: 「読んだお知らせ」の表を足し、記録の無いものを未読にする。
 * 表が増えるうえ、登録したばかりの会員に過去のお知らせが全部未読で並ぶ。
 *
 * @design 未読は slug 単位で、言語版ごとではない
 *
 * お知らせは言語ごとに 1 行あり、通知の `target_id` は送ったときに保存した言語の
 * 行を指す。読む人には別の言語の行が出ることがあるので、数える・既読にする・
 * 送信済みかを見るのすべてで slug を経由する。日本語の行から送った未読は、英語の
 * 画面で開いても消える。
 *
 * @design 未読に数えるのは、画面の言語の一覧に並ぶお知らせだけ
 *
 * 下書きに戻した・削除したお知らせや、英語で公開していないお知らせ（英語の画面の
 * 一覧に並ばない）の未読を数えると、開いて消せるものが無いのにベルが点いたままに
 * なる。並ぶかどうかの規則は一覧と同じ `lib/announcements/locale-queries.ts` に
 * 置いてある。言語を切り替えると件数が変わるのはこのため。
 */

/** この会員の、お知らせの未読の通知 */
function unreadOf(userId: string, ...conditions: SQL[]): SQL | undefined {
  return and(
    eq(notifications.userId, userId),
    eq(notifications.type, ANNOUNCEMENT_NOTIFICATION_TYPE),
    isNull(notifications.readAt),
    ...conditions,
  );
}

/**
 * このお知らせを会員の未読として送ってあるか（どの言語版から送ったかは問わない）
 * お知らせ送信済み判定
 *
 * 言語版ごとに見ると、英訳を後から足して公開したときに、もう読んだお知らせが
 * 全員の未読に戻ってしまう。
 *
 * 送った言語版の行を削除すると、行を指す通知と結び付かなくなり「まだ送っていない」に
 * 戻る。未読も同時に消えるので、残る言語版からもう一度送れるほうに倒している。
 *
 * @param executor - 実行する接続（トランザクションの中からも外からも呼べる）
 * @param slug - お知らせの slug
 */
export async function hasNotifiedAnnouncement(
  executor: TransactionClient | typeof db,
  slug: string,
): Promise<boolean> {
  const [existing] = await executor
    .select({ id: notifications.id })
    .from(notifications)
    .innerJoin(announcements, eq(announcements.id, notifications.targetId))
    .where(
      and(
        eq(notifications.type, ANNOUNCEMENT_NOTIFICATION_TYPE),
        eq(announcements.slug, slug),
      ),
    )
    .limit(1);
  return existing !== undefined;
}

/**
 * お知らせを、いまの会員全員の未読にする。送ってあれば何もしない
 * お知らせ配布
 *
 * 1 本の `INSERT ... SELECT` で、全員に付くか誰にも付かないかのどちらかにする。
 * 会員ごとに INSERT すると、途中でサーバーレスの関数が止まったときに一部の人だけに
 * 付き、どこまで送れたかも分からない。お知らせの保存と同じトランザクションで呼ぶ。
 *
 * 通知の書き込みの入口（`create-notification.ts`）を通らないのは、あちらが
 * 受け取る人を 1 人ずつ渡す形で、会員の一覧をアプリに読み出すことになるため。
 *
 * 受け取るのはプロフィールのある（ユーザー名を決めた）会員で、利用停止中の人と、
 * 退会した・退会を受け付けた人には作らない。退会の処理は通知を消した後に
 * プロフィールを匿名化するので、受け付けた時点で外さないと消した行が作り直される。
 *
 * @param tx - お知らせを保存するトランザクション
 * @param announcement - 保存したお知らせの行
 * @returns 未読を付けた人数。送信済みなら undefined
 */
export async function notifyMembersOnce(
  tx: TransactionClient,
  announcement: { readonly id: string; readonly slug: string },
): Promise<number | undefined> {
  if (await hasNotifiedAnnouncement(tx, announcement.slug)) return undefined;

  // INSERT の列名に表の名前を付けると Postgres が受け付けない（Drizzle の列を
  // 差し込むと表の名前が付く）ので、列名だけは文字で書く
  const inserted = await tx.execute(sql`
    INSERT INTO ${notifications} (user_id, type, target_type, target_id)
    SELECT
      ${profiles.id},
      ${ANNOUNCEMENT_NOTIFICATION_TYPE},
      ${NotificationTargetType.Announcement},
      ${announcement.id}::uuid
    FROM ${profiles}
    WHERE ${profiles.bannedAt} IS NULL
      AND ${profiles.deletedAt} IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM ${accountDeletions}
        WHERE ${accountDeletions.userId} = ${profiles.id}
      )
    ON CONFLICT DO NOTHING
  `);
  return inserted.count;
}

/**
 * この会員がまだ読んでいないお知らせの slug（画面の言語の一覧に並ぶものだけ）
 * 未読お知らせslug取得
 *
 * 件数はこの長さ。英語と日本語の行の両方から送られていても 1 件に畳む。
 * 失敗したら空（印とベルが消えるだけで、一覧は読める）。
 *
 * @param userId - 会員
 * @param locale - 画面の言語
 */
export async function listUnreadAnnouncementSlugs(
  userId: string,
  locale: SupportedLocale,
): Promise<readonly string[]> {
  try {
    const rows = await db
      .selectDistinct({ slug: announcements.slug })
      .from(notifications)
      .innerJoin(announcements, eq(announcements.id, notifications.targetId))
      .where(
        unreadOf(
          userId,
          inArray(announcements.slug, listedAnnouncementSlugsFor(locale)),
        ),
      );
    return rows.map((row) => row.slug);
  } catch (error) {
    logExternalError(
      "listUnreadAnnouncementSlugs",
      "failed to list unread announcements",
      error,
    );
    return [];
  }
}

/**
 * お知らせ 1 件を既読にする（どの言語版から送った未読でも）
 * お知らせ既読化
 *
 * いま公開中かは見ない。開いた直後に下書きへ戻されたお知らせも読んだことに変わりは
 * なく、公開し直したときに未読へ戻さないため。
 *
 * @returns 未読だったものを既読にしたら true（ベルの件数を取り直す合図に使う）
 */
export async function markAnnouncementRead(
  userId: string,
  slug: string,
  now: Date = new Date(),
): Promise<boolean> {
  const marked = await db
    .update(notifications)
    .set({ readAt: now })
    .where(
      unreadOf(
        userId,
        inArray(
          notifications.targetId,
          db
            .select({ id: announcements.id })
            .from(announcements)
            .where(eq(announcements.slug, slug)),
        ),
      ),
    )
    .returning({ id: notifications.id });
  return marked.length > 0;
}

/**
 * 画面の言語の一覧に並ぶお知らせを、すべて既読にする
 * お知らせ全既読化
 *
 * 並ばないもの（英語の画面での、日本語だけのお知らせ等）の未読は残す。見せて
 * いないものを既読にすると、並ぶ言語に切り替えたときに新着だと分からない。
 */
export async function markAllAnnouncementsRead(
  userId: string,
  locale: SupportedLocale,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: now })
    .where(
      unreadOf(
        userId,
        inArray(
          notifications.targetId,
          db
            .select({ id: announcements.id })
            .from(announcements)
            .where(
              inArray(announcements.slug, listedAnnouncementSlugsFor(locale)),
            ),
        ),
      ),
    );
}
