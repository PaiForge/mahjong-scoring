import { z } from "zod";
import { parseJstDateTimeLocal } from "@mahjong-scoring/features/jst";

import { isSupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  AnnouncementStatus,
  isAnnouncementStatus,
} from "@/lib/announcement-status";
import { ANNOUNCEMENT_SLUG_MAX_LENGTH } from "@/lib/announcements/slug";

/** 管理フォームから受け取るお知らせ入力値 */
export interface AnnouncementInput {
  readonly slug: string;
  readonly title: string;
  readonly content: string;
  readonly locale: string;
  readonly status: string;
  /**
   * 公開日時。`<input type="datetime-local">` の値（`YYYY-MM-DDTHH:mm`）を
   * そのまま受け取り、サーバーが JST の壁時計として読む（`parseJstDateTimeLocal`）。
   * フォームの未入力は null で表現される
   */
  readonly publishedAt: string | null;
  readonly pinned: boolean;
  /**
   * 会員全員の通知に未読として付けるか。公開状態で保存するときだけ効き、
   * 送信済みのお知らせには何もしない（`notifyMembersOnce`）
   */
  readonly notifyMembers: boolean;
}

/**
 * お知らせ入力のバリデーションエラー（admin.announcements の i18n キー）
 */
export type AnnouncementValidationError =
  | "errorSlugRequired"
  | "errorSlugFormat"
  | "errorTitleRequired"
  | "errorContentRequired"
  | "errorLocaleInvalid"
  | "errorStatusInvalid"
  | "errorPublishedAtRequired"
  | "errorPublishedAtInvalid";

/**
 * 各フィールドの最大長。
 *
 * 入力欄の `maxLength` もここから引くこと。DB 側は
 * `announcements.slug` / `.title` がいずれも `varchar(255)` で、
 * フォームに数値を書き写すと超過した入力が検証まで届かず
 * Postgres のエラーになる。
 */
export const ANNOUNCEMENT_LIMITS = {
  slug: ANNOUNCEMENT_SLUG_MAX_LENGTH,
  title: 255,
} as const;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * お知らせの入力の形
 * お知らせ入力スキーマ
 *
 * Server Action の引数は外から任意の本文で呼べるので、項目の規則
 * （{@link validateAnnouncement}）の前に、型どおりの形であることを確かめる。
 * 文字列でない値は `.length` や正規表現の検査をすり抜けるか、DB で投げる。
 * 本文の天井は、管理者が書く記事として十分大きい値（text 列に上限は無い）。
 */
const announcementInputSchema = z.object({
  slug: z.string().max(1000),
  title: z.string().max(1000),
  content: z.string().max(200_000),
  locale: z.string().max(20),
  status: z.string().max(50),
  publishedAt: z.string().max(100).nullable(),
  pinned: z.boolean(),
  notifyMembers: z.boolean(),
});

/**
 * Server Action の引数をお知らせの入力として読む。形が違えば undefined
 * お知らせ入力の読み取り
 */
export function parseAnnouncementInput(
  data: unknown,
): AnnouncementInput | undefined {
  const parsed = announcementInputSchema.safeParse(data);
  return parsed.success ? parsed.data : undefined;
}

/**
 * お知らせ入力のバリデーション。
 * 問題があれば i18n キー（admin.announcements 名前空間）を、なければ undefined を返す。
 */
export function validateAnnouncement(
  data: AnnouncementInput,
): AnnouncementValidationError | undefined {
  if (!data.slug) {
    return "errorSlugRequired";
  }
  if (
    data.slug.length > ANNOUNCEMENT_LIMITS.slug ||
    !SLUG_PATTERN.test(data.slug)
  ) {
    return "errorSlugFormat";
  }
  if (!data.title || data.title.length > ANNOUNCEMENT_LIMITS.title) {
    return "errorTitleRequired";
  }
  if (!data.content) {
    return "errorContentRequired";
  }
  if (!isSupportedLocale(data.locale)) {
    return "errorLocaleInvalid";
  }
  if (!isAnnouncementStatus(data.status)) {
    return "errorStatusInvalid";
  }
  if (data.status === AnnouncementStatus.Published && !data.publishedAt) {
    return "errorPublishedAtRequired";
  }
  if (data.publishedAt && !parseJstDateTimeLocal(data.publishedAt)) {
    return "errorPublishedAtInvalid";
  }
  return undefined;
}

/**
 * この保存で会員に未読を付けるか
 * 未読配布の要否
 *
 * 下書きには付けない。お知らせのタブに並ばず、開いて消せないため。フォームも
 * 公開状態のときだけチェックを出すが、Server Action は外から任意の値で呼べる。
 */
export function shouldNotifyMembers(data: AnnouncementInput): boolean {
  return data.notifyMembers && data.status === AnnouncementStatus.Published;
}
