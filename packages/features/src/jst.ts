/**
 * JST の暦
 * JST暦
 *
 * アプリの日付境界（「今日」「今週」「今月」）はサーバーの TZ ではなく
 * `Asia/Tokyo` で切る。利用者は日本在住が前提で、深夜 0 時に日が変わるのが
 * 自然。Vercel のサーバーは UTC、ブラウザは JST なので、ローカル時刻
 * （`getFullYear` / `getDay` / `setHours` 等）で区切るとサーバーとクライアントが
 * 別の境界を見て、JST の 0〜9 時に「今週」「今月」の範囲が最大 9 時間ずれる。
 *
 * JST は夏時間が無く UTC+9 固定なので、`Intl` を使わず 9 時間ずらした UTC の暦を
 * そのまま JST の暦として扱える。`Intl.DateTimeFormat` で表示する箇所は
 * {@link JST_TIME_ZONE} を `timeZone` に渡す。
 *
 * 日付境界を扱うテストは TZ を複数回して書く（`describe.each` +
 * `vi.stubEnv("TZ", tz)`。`process.env.TZ =` の直書きは turbo の lint が警告する）。
 * 開発機は JST なので 1 つの TZ では再現せず、CI（UTC）か本番でだけ出る。
 * 期待値は `new Date("...+09:00")` の絶対瞬間で書く — `new Date(y, m, d)`
 * （ローカル時刻）で組むと期待値も TZ ごと一緒にずれて失敗が隠れる。
 * postgres.js は `date` 型を文字列で返すので、DB が JST で切った暦日を `Date` に
 * 組み直さない。
 *
 * 表示の関数（`formatJst*`）は `locale` を受ける（省略させない — 省略できた頃、英語に
 * 対応したアプリが渡し忘れ、英語の画面に日本語の書式の日付が残った）。英語（`en`）は
 * `en-US` の書式で、**時刻は英語でも JST のまま**（サービスの暦は JST で、
 * 英語の画面でも「今日」「期限」は JST で切る。変えるのは表記だけ）。英語では
 * 単独で出る時刻と期限に「JST」を添え（`formatJstDateTimeWithZone`・
 * `formatJstDeadline`）、表は見出しで「(JST)」と言う — 日本の外の利用者が自分の
 * 地域の時刻と読まないよう。
 * モバイルは端末の言語から決めたアプリの言語（`useAppLocale()`）を、web は表示中の
 * ページの言語を渡す。日付の区切り
 * （`jstStartOfDay` 等の業務境界）は言語に依らない。
 *
 * このモジュールは純粋。
 */

import type { SupportedLocale } from "./i18n/locales";

/** `Intl.DateTimeFormat` の `timeZone` に渡す JST の識別子 */
export const JST_TIME_ZONE = "Asia/Tokyo";

/** UTC から JST へのずれ（+9 時間） */
export const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * JST で見た年月日と曜日
 * JST年月日
 */
export interface JstCalendarDate {
  readonly year: number;
  /** 1〜12 */
  readonly month: number;
  /** 1〜31 */
  readonly day: number;
  /** 0 = 日曜 〜 6 = 土曜 */
  readonly weekday: number;
}

/**
 * 瞬間を JST の年月日・曜日に分解する
 * JST年月日分解
 *
 * 暦の計算（週の月曜・月初など）はこの値で行い、境界の瞬間は
 * {@link jstStartOfDay} で組み立て直す。
 */
export function jstCalendarDate(instant: Date): JstCalendarDate {
  const shifted = new Date(instant.getTime() + JST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/**
 * JST の年月日の 0:00 を表す瞬間
 * JST日開始
 *
 * `month` は 1〜12。範囲外の `month` / `day` は `Date.UTC` と同じく繰り上がる
 * （`month` 13 は翌年 1 月、`day` 0 は前月の末日）ので、呼び出し側は
 * 月またぎ・年またぎを自分で畳まなくてよい。
 */
export function jstStartOfDay(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - JST_OFFSET_MS);
}

/**
 * `instant` が属する JST の月の 1 日 0:00
 * JST月初
 *
 * 月間ランキングの母集団（「今月」）の境目。JST の 1 日 0〜9 時も当月に数える。
 */
export function jstStartOfMonth(instant: Date): Date {
  const { year, month } = jstCalendarDate(instant);
  return jstStartOfDay(year, month, 1);
}

/**
 * JST での日付キー（`YYYY-MM-DD`）
 * JST日付キー
 *
 * 無料枠の DB の `day` 列・未ログインの cookie・日別集計のグループ化が
 * この文字列をキーにする。
 */
export function jstDayKey(instant: Date): string {
  return new Date(instant.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

const JST_DAY_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * JST の日付キー（`YYYY-MM-DD`）を年・月・日の数に分ける
 * JST日付キー解析
 *
 * {@link jstDayKey} の逆向き。形が違う値と、暦に無い日（`2026-02-30`）は
 * undefined。URL・要求の本文・端末の保存領域のような外から来た日付キーは
 * これ（か {@link isJstDayKey}）を通す。
 */
export function parseJstDayKey(
  dayKey: string,
):
  | { readonly year: number; readonly month: number; readonly day: number }
  | undefined {
  const match = JST_DAY_KEY_PATTERN.exec(dayKey);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // jstStartOfDay は範囲外の月・日を繰り上げる（2026-02-30 → 2026-03-02）ので、
  // 日付キーへ戻して元の文字列と一致するかで暦に有る日かを判定する
  if (jstDayKey(jstStartOfDay(year, month, day)) !== dayKey) return undefined;
  return { year, month, day };
}

/**
 * 値が暦に有る JST の日付キー（`YYYY-MM-DD`）か
 * JST日付キー判定
 *
 * 判定は {@link parseJstDayKey} と同じ。
 */
export function isJstDayKey(value: string): boolean {
  return parseJstDayKey(value) !== undefined;
}

/**
 * JST の日付（`YYYY-MM-DD`）の 0:00 を、`+09:00` 付きの ISO 8601 の日時で表す
 * JST日開始日時文字列
 *
 * {@link jstDayKey} の逆向き。日付だけを持つ値（章の公開日・ヒートマップの日付
 * キー）を日時として扱うときに使う。そのまま `new Date()` に渡せるほか、
 * 外へ出す日時（OGP の `article:published_time`・JSON-LD の `datePublished`）は
 * JST のオフセットのまま見せたいので、UTC に直さない文字列で返す。
 */
export function jstDayStartIso(dayKey: string): string {
  return `${dayKey}T00:00:00+09:00`;
}

/**
 * 瞬間を JST の `<input type="datetime-local">` の値（`YYYY-MM-DDTHH:mm`）にする
 * JST日時入力値
 *
 * datetime-local の値はタイムゾーンを持たず、ブラウザは端末のローカル時刻として
 * 読み書きする（`getTimezoneOffset` で直す / `new Date("YYYY-MM-DDTHH:mm")` で
 * 読む）。それでは JST 以外の端末で開いた入力欄だけが、JST で表示する一覧と
 * 別の時刻を見せる。入力欄の値は常に JST の壁時計として扱い、瞬間との変換は
 * この関数と {@link parseJstDateTimeLocal} だけで行う。秒以下は切り捨てる。
 */
export function toJstDateTimeLocal(instant: Date): string {
  return new Date(instant.getTime() + JST_OFFSET_MS).toISOString().slice(0, 16);
}

/** datetime-local の値の形。`step` を秒単位にした入力欄は秒まで送ってくる */
const DATE_TIME_LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

/**
 * JST の datetime-local の値（`YYYY-MM-DDTHH:mm[:ss]`）を瞬間にする
 * JST日時入力値解析
 *
 * {@link toJstDateTimeLocal} の逆向き。実行環境のタイムゾーンに依らず JST の
 * 壁時計として読む。形が違う値・存在しない日時（2 月 30 日など）は `null`。
 */
export function parseJstDateTimeLocal(value: string): Date | null {
  if (!DATE_TIME_LOCAL_PATTERN.test(value)) return null;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const instant = new Date(`${withSeconds}+09:00`);
  if (Number.isNaN(instant.getTime())) return null;
  // Date は 2 月 30 日を 3 月 2 日へ繰り上げて受け取るので、戻して突き合わせる
  if (toJstDateTimeLocal(instant) !== value.slice(0, 16)) return null;
  return instant;
}

const JST_DATE_TIME_FORMATS: Readonly<
  Record<SupportedLocale, Intl.DateTimeFormat>
> = {
  ja: new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: JST_TIME_ZONE,
  }),
  // 英語は en-US の既定の並び（「Sep 19, 2026, 8:22 AM」）。12 時間表記は
  // en-US の慣習に合わせる。時刻は JST のまま
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: JST_TIME_ZONE,
  }),
};

/**
 * 時刻の後ろに添えるタイムゾーンの印（言語ごと）
 *
 * 日本語は付けない — 日本語の利用者には JST が当たり前で、既存の表示を変えない。
 * 英語は「JST」を付ける。英語の利用者は日本の外にいることが多く、印の無い時刻は
 * 自分の地域の時刻と読まれる（米国では日付ごと 1 日ずれて見える）。`Intl` の
 * `timeZoneName: "short"` は en-US で「GMT+9」になるので使わず、回数制限の案内
 * （「midnight Japan time (JST)」）と同じ「JST」を書く。
 */
const JST_TIME_ZONE_LABELS: Readonly<Partial<Record<SupportedLocale, string>>> =
  {
    en: "JST",
  };

/** 時刻の文字列に、その言語のタイムゾーンの印を添える */
function withJstLabel(formatted: string, locale: SupportedLocale): string {
  const label = JST_TIME_ZONE_LABELS[locale];
  return label === undefined ? formatted : `${formatted} ${label}`;
}

/**
 * 日時を JST の「2026/10/02 10:30」の形にする
 * JST日時表示
 *
 * 時刻は 24 時間表記。サーバーで描く画面とクライアントで描く画面が同じ文字列を
 * 出すよう、実行環境のタイムゾーンに依らず JST で整形する。
 * 英語は「Oct 2, 2026, 10:30 AM」（JST の時刻を en-US の書式で）。
 *
 * タイムゾーンの印は付けない。表の列のように見出しで JST と言える所で使う
 * （英語の見出しが「Date (JST)」）。時刻が単独で出る所（通知の日時）は
 * {@link formatJstDateTimeWithZone}。
 *
 * @param instant - 表示する瞬間
 * @param locale - 表示する言語
 */
export function formatJstDateTime(
  instant: Date,
  locale: SupportedLocale,
): string {
  return JST_DATE_TIME_FORMATS[locale].format(instant);
}

/**
 * 日時を JST で表示し、英語ではタイムゾーンの印を添える
 * JST日時表示（印付き）
 *
 * 日本語は {@link formatJstDateTime} と同じ「2026/10/02 10:30」。英語は
 * 「Oct 2, 2026, 10:30 AM JST」（印の理由は {@link JST_TIME_ZONE_LABELS}）。
 * 見出しで JST と言えない、時刻が単独で出る所（通知の日時）で使う。
 *
 * @param instant - 表示する瞬間
 * @param locale - 表示する言語
 */
export function formatJstDateTimeWithZone(
  instant: Date,
  locale: SupportedLocale,
): string {
  return withJstLabel(formatJstDateTime(instant, locale), locale);
}

const JST_DATE_LONG_FORMATS: Readonly<
  Record<SupportedLocale, Intl.DateTimeFormat>
> = {
  ja: new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: JST_TIME_ZONE,
  }),
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: JST_TIME_ZONE,
  }),
};

/**
 * 日時を JST の「2026年10月2日」の形にする
 * JST日付長形式表示
 *
 * 曜日や時刻は出さない。{@link formatJstDateTime} と同じく、実行環境の
 * タイムゾーンに依らず JST の日付で整形する。英語は「October 2, 2026」。
 *
 * @param instant - 表示する瞬間
 * @param locale - 表示する言語
 */
export function formatJstDateLong(
  instant: Date,
  locale: SupportedLocale,
): string {
  return JST_DATE_LONG_FORMATS[locale].format(instant);
}

const JST_DEADLINE_FORMATS: Readonly<
  Partial<Record<SupportedLocale, Intl.DateTimeFormat>>
> = {
  // 英語は「January 4, 2027 at 1:00 PM」（月を長く書くと ICU が日付と時刻を
  // 「at」でつなぐ）。日付だけだと、日本より時刻が遅い地域（米州）では実際の
  // 期限の翌日の日付を読むことになるので、時刻まで出す
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: JST_TIME_ZONE,
  }),
};

/**
 * 期限（Pro の終わり・次に買えるようになる時）を表示する
 * JST期限表示
 *
 * 日本語は {@link formatJstDateLong} と同じ「2026年10月2日」（既存の表示を変えない）。
 * 英語は「January 4, 2027 at 1:00 PM JST」で、時刻と JST の印まで出す。期限は
 * 購入の瞬間から数えた瞬間（30 日パスは 30×24 時間）で、JST の日付だけを出すと
 * 米州の利用者には 1 日遅い日付に見える。
 *
 * @param instant - 期限の瞬間
 * @param locale - 表示する言語
 */
export function formatJstDeadline(
  instant: Date,
  locale: SupportedLocale,
): string {
  const format = JST_DEADLINE_FORMATS[locale];
  return format === undefined
    ? formatJstDateLong(instant, locale)
    : withJstLabel(format.format(instant), locale);
}

/**
 * JST の日付（`YYYY-MM-DD`）を「2026年10月2日」の形にする
 * JST日付キー長形式表示
 *
 * 日付だけを持つ値（章の公開日・ヒートマップの日付キー）向けの
 * {@link formatJstDateLong}。英語は「October 2, 2026」。
 *
 * @param dayKey - JST の日付（`YYYY-MM-DD`）
 * @param locale - 表示する言語
 */
export function formatJstDayKeyLong(
  dayKey: string,
  locale: SupportedLocale,
): string {
  return formatJstDateLong(new Date(jstDayStartIso(dayKey)), locale);
}

const JST_MONTH_DAY_FORMATS: Readonly<
  Partial<Record<SupportedLocale, Intl.DateTimeFormat>>
> = {
  // 英語は en-US の「Oct 2」。数字だけの「10/2」は英語でも読めるが、日本語の
  // 画面の書式をそのまま残すことになるので、月を略称で書く en-US の慣習に合わせる
  en: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: JST_TIME_ZONE,
  }),
};

/**
 * JST の日付（`YYYY-MM-DD`）を「10/2」の形にする
 * JST日付キー月日表示
 *
 * 棒グラフの軸のように幅が限られる所で使う。日本語は文字列を分解するだけで
 * 実行環境のタイムゾーンに依らない。月日は 0 埋めしない。英語は「Oct 2」
 * （`en-US` の `month: "short", day: "numeric"`。JST の 0:00 を JST で整形する
 * ので、日付はずれない）。
 *
 * @param dayKey - JST の日付（`YYYY-MM-DD`）
 * @param locale - 表示する言語（日本語は「10/2」）
 */
export function formatJstDayKeyMonthDay(
  dayKey: string,
  locale: SupportedLocale,
): string {
  const format = JST_MONTH_DAY_FORMATS[locale];
  if (format) return format.format(new Date(jstDayStartIso(dayKey)));
  const [, month, day] = dayKey.split("-");
  return `${Number(month)}/${Number(day)}`;
}
