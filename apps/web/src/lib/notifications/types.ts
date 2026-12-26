/**
 * 通知の対象の表
 * 通知対象種別
 *
 * `notifications.target_type` の値。対象の行の id（`target_id`）と対で入り、
 * 一意インデックスの一部として「同じ事実には 1 通知」を担う。
 *
 * 通知の種別（`notifications.type`）は web とアプリが同じ文面を出すため
 * `@mahjong-scoring/features/notifications/types` に置いている。こちらは
 * 書き込み側（サーバー）だけが使う。
 */
export const NotificationTargetType = {
  Purchase: "purchase",
  BenefitGrant: "benefit_grant",
  Announcement: "announcement",
} as const;
export type NotificationTargetType =
  (typeof NotificationTargetType)[keyof typeof NotificationTargetType];

/**
 * お知らせの未読を表す通知の種別（`notifications.type` の値）
 * お知らせの未読の種別
 *
 * 会員が「そのお知らせをまだ読んでいない」ことを表す行に入る。行そのものは
 * どこにも並ばない — 通知ページの「お知らせ」タブは、通知の行ではなく公開中の
 * お知らせを全部並べ、未読の行に印を付けるだけに使う（読み書きは
 * `announcements.ts`）。
 *
 * @design features の `NotificationType` には足さない
 *
 * あちらは「あなた宛て」の一覧に並ぶ種別の登録簿で、足すと文面・遷移先・行頭の
 * 見た目の分岐をすべて書かされる。この種別はどれも使わないので、使われない文面を
 * 作らないためにサーバーの中だけの値にしている。
 */
export const ANNOUNCEMENT_NOTIFICATION_TYPE = "announcement";
