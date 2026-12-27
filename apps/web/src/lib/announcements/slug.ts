/**
 * お知らせの slug の長さの上限
 * お知らせslug上限
 *
 * `announcements.slug` の `varchar(255)`。管理画面の入力の検証と、既読化の入口
 * （web の Server Action・アプリ向け API）がクライアントの値を絞るのに使う。
 */
export const ANNOUNCEMENT_SLUG_MAX_LENGTH = 255;
