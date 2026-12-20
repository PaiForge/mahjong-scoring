import { GLOSSARY_PATH } from "@mahjong-scoring/features/glossary/routes";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { webLocalePath } from "@mahjong-scoring/features/i18n/web-locale-path";
import {
  ANNOUNCEMENTS_PATH,
  DAILY_PROBLEM_HREF,
  DOJO_PATH,
  LESSONS_PATH,
  MY_RECORD_PATH,
  MYPAGE_ACCOUNT_PATH,
  MYPAGE_NOTIFICATIONS_PATH,
  MYPAGE_PATH,
  MYPAGE_PLAN_PATH,
  PRACTICE_PATH,
  PREFERENCES_PATH,
  REFERENCE_PATH,
  REFERENCE_YAKU_PATH,
} from "@mahjong-scoring/features/routes";
import {
  tehaiPatternGuideHref,
  tehaiPatternGuidesIn,
} from "@mahjong-scoring/features/tehai-patterns/guides";

/**
 * アプリの中に同じ画面があるパスの先頭
 *
 * お知らせの本文のリンクは web の記事として書かれる（`/lessons` のような
 * サイト内のパス）。アプリにも同じパスの画面があるものはアプリの中で開き、
 * 無いもの（ランキング・規約等）は web のページをブラウザで開く。
 * リファレンスは web だけのページ（`/reference/demo` 等）があるので、
 * アプリにある画面だけを並べる。
 *
 * マイページの下も同じで、アプリにある画面（マイレコードと全履歴・アカウントと
 * 退会・通知）だけを並べる。プロフィールの編集（`/mypage/profile/edit`）は web だけに
 * 置く画面（`apps/mobile/CLAUDE.md`「アプリの中で他の利用者を見せない」）なので
 * ブラウザで開く。マイページの入口そのもの（`/mypage`）は {@link APP_PATHS}。
 * どれもゲストには画面の側が登録・ログインの案内を出す。
 *
 * 載せていないもの:
 * - `/leaderboard` — アプリの同じパスの画面は自分の順位だけで、web のページは
 *   他の利用者が並ぶランキング。記事が指すのは web のほうなので、ブラウザで開く
 * - `/mypage/setup-username` — 登録直後の 1 回だけ通る画面で、アプリの画面は
 *   ユーザー名を決めた後に開かれることを想定していない。web は状態を見て送り直す
 */
const APP_PATH_PREFIXES = [
  ANNOUNCEMENTS_PATH,
  DAILY_PROBLEM_HREF,
  DOJO_PATH,
  "/exam",
  LESSONS_PATH,
  MY_RECORD_PATH,
  MYPAGE_ACCOUNT_PATH,
  MYPAGE_NOTIFICATIONS_PATH,
  PRACTICE_PATH,
  PREFERENCES_PATH,
  REFERENCE_YAKU_PATH,
  GLOSSARY_PATH,
] as const;

/**
 * アプリの中に同じ画面があるパス（その下のパスは含めない）
 *
 * 下に web だけのページを持つ入口。先頭一致（{@link APP_PATH_PREFIXES}）に
 * 載せると、web だけのページまでアプリの中で開こうとして「見つかりません」になる。
 */
const APP_PATHS: ReadonlySet<string> = new Set([MYPAGE_PATH]);

/**
 * 手牌パターンの解説（`/lessons/patterns/<key>`）の置き場所
 *
 * `/lessons` の下だが、レッスン（`/lessons/<slug>`）と違ってアプリが本文を持つのは
 * features のレジストリに載った形だけで、辞書も日本語にしか無い。ここだけ
 * 先頭一致にせず、その言語で読める解説のパスだけをアプリの中で開く
 * （{@link isAppTehaiPatternGuidePath}）。
 */
const TEHAI_PATTERN_GUIDES_PATH = `${LESSONS_PATH}/patterns`;

/**
 * web とアプリで置き場所の違う画面（web のパス → アプリのパス）
 *
 * 点数表はアプリではタブにある。早見表の一覧（`/reference`）は持たず、
 * 点数表の下の行が役一覧・用語集の入口になるので、一覧も点数表へ送る。
 * ホームは web のログイン済みのトップ（`/dashboard`。URL は `/` のまま
 * 見える）と同じ画面。`/dojo/ranks` は
 * web が道場へ 301 で送る旧一覧。
 */
const APP_PATH_ALIASES: ReadonlyMap<string, string> = new Map([
  ["/", "/"],
  ["/dashboard", "/"],
  [REFERENCE_PATH, "/score-table"],
  ["/reference/score-table", "/score-table"],
  ["/dojo/ranks", DOJO_PATH],
]);

/**
 * アプリの中ではリンクにしないパスの先頭
 *
 * web の価格・購入（Stripe）・特商法の表記は、アプリの中から辿らせない
 * （App Store の審査ガイドライン 3.1.1。`apps/mobile/CLAUDE.md`）。
 * 本文の文字はそのまま出し、押せなくするだけにする。
 */
const UNLINKED_PATH_PREFIXES = [
  "/plan",
  "/tokushoho",
  MYPAGE_PLAN_PATH,
] as const;

/** パスが先頭のどれかに当たるか（同じ語で始まる別のパスは当てない） */
function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * 手牌パターンの解説の置き場所のうち、アプリの中で開けるパスか
 *
 * その言語の辞書で読める解説（`tehaiPatternGuidesIn`）のパスだけ。web に後から
 * 足された解説（この版のアプリが本文を持たない形）や、英語の端末で開いた
 * 日本語だけの解説は、アプリで開くと「見つかりません」になるのでブラウザに渡す。
 */
function isAppTehaiPatternGuidePath(
  pathname: string,
  locale: SupportedLocale,
): boolean {
  return tehaiPatternGuidesIn(locale).some(
    (guide) => tehaiPatternGuideHref(guide.key) === pathname,
  );
}

/** パスがアプリの中に同じ画面を持つか */
function isAppPath(pathname: string, locale: SupportedLocale): boolean {
  if (matchesPrefix(pathname, [TEHAI_PATTERN_GUIDES_PATH])) {
    return isAppTehaiPatternGuidePath(pathname, locale);
  }
  return APP_PATHS.has(pathname) || matchesPrefix(pathname, APP_PATH_PREFIXES);
}

/** 本文のリンクの開き方 */
export type AnnouncementLinkTarget =
  | { readonly kind: "app"; readonly path: string }
  | { readonly kind: "browser"; readonly url: string }
  /** リンクにしない（文字だけ出す） */
  | { readonly kind: "text" };

/**
 * お知らせの本文のリンクの開き先を決める
 * お知らせリンク解決
 *
 * サイト内のパス（`/` 始まり）はアプリに同じ画面があればアプリで、無ければ
 * web のページをブラウザで開く。価格・特商法のページはリンクにしない。それ以外（`https://` 等）はブラウザに渡す。
 * サイト自身の URL（`https://<サイト>/lessons`）もパスと同じに扱う。
 *
 * 言語はブラウザで開く web のページにだけ効く（`webLocalePath`。英語は
 * `/en/...`）。英語の端末の記事は英語の一覧・詳細からしか出ないので、
 * そこから開く web のページも英語にする（英語で未公開のページなら web が
 * 404 + noindex を返す。公開状態は web が持ち、アプリは見ない）。アプリの
 * 中で開くパスは言語を持たない（画面の言語は端末の言語で決まる）ので
 * そのまま。アプリの中で開くかどうかも、手牌パターンの解説を除いて言語に依らない
 * （解説は辞書のある言語でだけアプリで開く）。リンクにしない規則（価格・特商法）も言語に依らない。外のサイトの
 * URL は変えない。
 *
 * @param href - 本文のリンク先
 * @param siteUrl - web のサイトの URL（末尾の `/` なし）
 * @param locale - アプリの言語（`useAppLocale()`）
 */
export function resolveAnnouncementLink(
  href: string,
  siteUrl: string,
  locale: SupportedLocale,
): AnnouncementLinkTarget {
  const sitePath = href.startsWith(`${siteUrl}/`)
    ? href.slice(siteUrl.length)
    : href;
  if (!sitePath.startsWith("/") || sitePath.startsWith("//")) {
    return { kind: "browser", url: href };
  }
  // web の言語付き URL も、アプリの遷移・購入リンクの除外は同じ規則で判定する。
  // /english のような別のセグメントは取り除かない。query と hash は保つ。
  const path = sitePath.replace(/^\/(?:en|ja)(?=\/|[?#]|$)/, "") || "/";
  const normalizedPath = /^[?#]/.test(path) ? `/${path}` : path;
  const [pathname = normalizedPath] = normalizedPath.split(/[?#]/, 1);
  const suffix = normalizedPath.slice(pathname.length);
  if (matchesPrefix(pathname, UNLINKED_PATH_PREFIXES)) return { kind: "text" };
  const alias = APP_PATH_ALIASES.get(pathname);
  if (alias !== undefined) return { kind: "app", path: `${alias}${suffix}` };
  return isAppPath(pathname, locale)
    ? { kind: "app", path: normalizedPath }
    : {
        kind: "browser",
        url: `${siteUrl}${webLocalePath(normalizedPath, locale)}`,
      };
}
