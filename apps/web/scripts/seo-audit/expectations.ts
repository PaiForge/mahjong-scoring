/**
 * SEO 監査の期待値（移行前後で守るものと、意図して変えるもの）
 *
 * 監査（`build.ts` / `http.ts`）は、アプリの公開状態のモジュール
 * （`src/i18n/route-policy.ts`・`seo-alternates.ts`）を import せず、ここに
 * 期待値を独立に持つ。理由は 2 つ:
 *
 * - 監査は「アプリが出したもの」を外から確かめる検査で、出力を組んだのと同じ
 *   コードを期待値に使うと、そのコードの誤りを見逃す
 * - アプリのモジュールは ESM 専用の依存（`@pai-forge/riichi-mahjong`）を
 *   間接に引き込み、tsx（このパッケージでは CJS として解決する）から読めない
 *
 * その代わり `expectations.test.ts`（vitest）が、ここの値とアプリの公開状態・
 * hreflang の規則が一致することを検査する。英語のページを公開に切り替えたら、
 * `route-policy.ts` とここの両方を直す（片方だけだとテストが落ちる）。
 *
 * 日本語の索引対象・canonical・静的生成・HTTP の期待値は、ここではなく
 * baseline（移行前の成果物）から読む。日本語は「移行前と同じ」が期待値だから。
 */
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
} from "@mahjong-scoring/features/i18n/locales";
import { PRODUCTION_SITE_URL } from "@mahjong-scoring/features/site-url";

import { difference } from "./_lib/report";

/** 監査する言語（先頭が既定の言語。公開 URL に接頭辞を持たない） */
export const AUDIT_LOCALES: readonly string[] = [
  DEFAULT_LOCALE,
  ...SUPPORTED_LOCALES.filter((locale) => locale !== DEFAULT_LOCALE),
];

/** 本番の origin（canonical・hreflang・sitemap の絶対 URL の前置き） */
export const SITE_ORIGIN = PRODUCTION_SITE_URL;

/**
 * 英語で出して索引させるページ（ロケール非依存のパス。完全一致の行）
 *
 * `route-policy.ts` の英語の許可リストのうち `published-indexable` の完全一致の行。
 * トップ・レッスンの目次と 20 章・早見表のハブ・役一覧・用語集の一覧・点数表と、
 * 練習・昇級試験・はじめ方・体験の 25 ページ（練習の一覧、練習 11 種と昇級試験
 * 6 種の説明、和了形・聴牌形の設定、はじめ方、体験 2 つ、点数計算のデモ）、
 * 法務・運営情報・お問い合わせの入力・料金の 6 ページ（利用規約・プライバシー
 * ポリシー・特商法の表記・運営者情報・お問い合わせ・料金）。
 * どれも日本語で索引対象かつ静的生成のページ。用語のページはテンプレート
 * （{@link EN_INDEXABLE_TEMPLATES}）で持つ。
 */
export const EN_INDEXABLE_PATHS: readonly string[] = [
  "/",
  "/lessons",
  "/lessons/about-this-app",
  "/lessons/why-scoring-is-hard-to-learn",
  "/lessons/why-scoring-is-complex",
  "/lessons/mangan-ko-ron",
  "/lessons/mangan-ko-tsumo",
  "/lessons/mangan-oya-ron",
  "/lessons/mangan-oya-tsumo",
  "/lessons/yaku",
  "/lessons/jantou-fu",
  "/lessons/mentsu-fu",
  "/lessons/machi-fu",
  "/lessons/tehai-fu",
  "/lessons/chiitoitsu-score",
  "/lessons/pinfu-score",
  "/lessons/menzen-mentsu-score",
  "/lessons/furo-score",
  "/lessons/fu-doubling",
  "/lessons/ron-to-tsumo",
  "/lessons/tsumo-payments",
  "/lessons/oya-ron-scores",
  "/reference",
  "/reference/yaku",
  "/reference/glossary",
  "/reference/score-table",
  "/practice",
  "/practice/jantou-fu",
  "/practice/machi-fu",
  "/practice/mentsu-fu",
  "/practice/mentsu-jantou-fu",
  "/practice/total-fu",
  "/practice/yaku",
  "/practice/score-table",
  "/practice/score-calculation",
  "/practice/han-count",
  "/practice/yaku-han",
  "/practice/mangan-score-calculation",
  "/practice/agari-score",
  "/practice/tenpai-score",
  "/exam/mangan",
  "/exam/fu",
  "/exam/chiitoitsu",
  "/exam/pinfu",
  "/exam/fu-score",
  "/exam/score",
  "/getting-started",
  "/try/agari-score",
  "/try/mentsu-fu",
  "/reference/demo",
  "/terms",
  "/privacy",
  "/tokushoho",
  "/company",
  "/contact",
  "/plan",
];

/**
 * 英語で出して索引させる動的ルートのテンプレート（テンプレート → 当てるパスの形）
 *
 * 用語のページ。監査は用語のレジストリを読まない（アプリのモジュールを import
 * しない。理由はモジュールの TSDoc）ので、具体的な URL は baseline の日本語の
 * 索引対象のうちテンプレートに合うものから導く（{@link expectedEnIndexablePaths}）。
 * 日本語で索引させている用語だけが英語の期待値になり、用語の追加・削除は
 * baseline を採り直すまで期待値に入らない。
 */
export const EN_INDEXABLE_TEMPLATES: ReadonlyMap<string, RegExp> = new Map([
  ["/reference/glossary/[slug]", /^\/reference\/glossary\/[a-z][a-z0-9-]*$/],
]);

/**
 * 英語で索引させるパスか（完全一致の行かテンプレートに合う）
 *
 * テンプレートは形だけを見る（`route-policy.ts` と同じ）。slug の実在は
 * ページが確かめるので、期待する具体的な URL の列挙には
 * {@link expectedEnIndexablePaths} を使う。
 *
 * @param path - ロケール非依存のパス
 */
export function isEnIndexable(path: string): boolean {
  if (EN_INDEXABLE_PATHS.includes(path)) return true;
  return [...EN_INDEXABLE_TEMPLATES.values()].some((pattern) =>
    pattern.test(path),
  );
}

/**
 * 英語で索引させる具体的なパスの一覧（期待値）
 *
 * 完全一致の行に、日本語の索引対象（baseline の sitemap）のうちテンプレートに
 * 合うものを足す。英語の成果物・sitemap・HTTP の期待値に使う。
 *
 * @param jaIndexable - 日本語で索引させるロケール非依存のパス
 */
export function expectedEnIndexablePaths(
  jaIndexable: Iterable<string>,
): readonly string[] {
  const templated = [...jaIndexable].filter(
    (path) =>
      !EN_INDEXABLE_PATHS.includes(path) &&
      [...EN_INDEXABLE_TEMPLATES.values()].some((pattern) =>
        pattern.test(path),
      ),
  );
  return [...EN_INDEXABLE_PATHS, ...new Set(templated)];
}

/** チャレンジ型の練習（昇級試験を含む）の説明ページ（`EN_INDEXABLE_PATHS` の部分集合） */
const EN_CHALLENGE_PRACTICE_PATHS: readonly string[] = [
  "/practice/jantou-fu",
  "/practice/machi-fu",
  "/practice/mentsu-fu",
  "/practice/mentsu-jantou-fu",
  "/practice/total-fu",
  "/practice/yaku",
  "/practice/score-table",
  "/practice/score-calculation",
  "/practice/han-count",
  "/practice/yaku-han",
  "/practice/mangan-score-calculation",
  "/exam/mangan",
  "/exam/fu",
  "/exam/chiitoitsu",
  "/exam/pinfu",
  "/exam/fu-score",
  "/exam/score",
];

/**
 * 英語で出しているが索引させない会員の画面（認証・ダッシュボード・マイページ・設定）
 *
 * どれも閲覧者ごとの内容で、英語では noindex で出す（日本語の robots は変えない）。
 * 英語のマイページは robots.txt でも除外する（{@link EN_ROBOTS_DISALLOW_ADDITIONS}）。
 */
const EN_MEMBER_NOINDEX_PATHS: readonly string[] = [
  "/sign-in",
  "/sign-up",
  "/sign-up/verify-email",
  "/forgot-password",
  "/reset-password",
  "/banned",
  "/dashboard",
  "/mypage",
  "/mypage/account",
  "/mypage/account/delete",
  "/mypage/challenges",
  "/mypage/challenges/results",
  "/mypage/notifications",
  "/mypage/plan",
  "/mypage/profile/edit",
  "/mypage/setup-username",
  "/mypage/weak-yaku",
  "/preferences",
  "/preferences/yaku-order",
];

/**
 * 英語で出しているが索引させないページ（ロケール非依存のパス）
 *
 * `route-policy.ts` の英語の `published-noindex`。練習・昇級試験の play / training /
 * result（17 × 3）、和了形・聴牌形の play、道場、段級位の詳細 6 件、会員の画面 18 件
 * （{@link EN_MEMBER_NOINDEX_PATHS}）と、お問い合わせの確認・完了、お知らせの一覧。
 * お知らせの詳細は DB 由来で具体的な URL を列挙できないので、テンプレート
 * （{@link EN_NOINDEX_TEMPLATES}）で持つ。段級位の詳細は
 * アプリではテンプレート（`/dojo/ranks/[slug]`）だが、監査はレジストリを読まない
 * （モジュールの TSDoc）ので slug を文字列で並べる。`expectations.test.ts` が
 * route-policy の集合との一致を落とす。
 *
 * @design 英語の noindex は動的でよい
 * どれも閲覧者ごとの内容（結果の cookie と searchParams・受験資格のガード・本人の
 * 段級位・ログイン状態）で、日本語でも多くが動的に描かれる。静的生成を求めるのはクローラーが
 * 初期 HTML を読む索引対象だけで、noindex の静的 / 動的は日本語の分類（baseline の
 * 静的生成の台帳）に従う。build の監査はこれらのうち日本語で静的だったものだけを
 * 200 の静的な HTML として期待し、HTTP の監査は全件をゲストで取得して noindex・
 * 言語・hreflang を確かめる。要ログインのページ（マイページ・設定の一部）は、ゲストでは
 * 英語のログイン（`/en/sign-in?redirect=…`）への 3xx になる。
 */
export const EN_NOINDEX_PATHS: readonly string[] = [
  ...EN_CHALLENGE_PRACTICE_PATHS.flatMap((path) =>
    ["play", "training", "result"].map((subpage) => `${path}/${subpage}`),
  ),
  "/practice/agari-score/play",
  "/practice/tenpai-score/play",
  "/dojo",
  "/dojo/ranks/kyu-5",
  "/dojo/ranks/kyu-4",
  "/dojo/ranks/kyu-3",
  "/dojo/ranks/kyu-2",
  "/dojo/ranks/kyu-1",
  "/dojo/ranks/dan-1",
  ...EN_MEMBER_NOINDEX_PATHS,
  "/contact/confirm",
  "/contact/success",
  "/announcements",
  "/daily-problem",
  "/daily-problem/sanma",
];

/**
 * 英語で出しているが索引させない動的ルートのテンプレート（テンプレート → 当てるパスの形）
 *
 * お知らせの詳細。英語で書いた行だけを出し（日本語へ fallback しない）、英語の行が
 * 無い slug はページが 404 にする。slug は DB 由来で、アプリも具体的なパスへ展開
 * しない（`route-policy.ts` の `TEMPLATE_EXPANSIONS` が空）。監査は日本語の URL に
 * `/en` を付けた未公開の英語の検査（hard 404）からこの形のパスを外し、未知の slug は
 * 「404 か noindex」の 1 件で見る（`http.ts` の `/en/announcements/__audit_unknown__`）。
 *
 * 問題ページ（`/problems/[id]`）も DB 由来で、具体的なパスへ展開しない。日本語では
 * 本日の問題として出した問題だけを索引させて sitemap に載せるが、英語はどの問題も
 * noindex で出す。日本語の sitemap にある問題の URL に `/en` を付けると 200 が返るので、
 * ここに無いと監査が「未公開の英語なのに 404 でない」と誤って指摘する。お知らせと
 * 違い ID の形（小文字の 16 進 16 桁）が決まっているので、形に合わないパスは未公開の
 * まま（hard 404 を期待する側）に残す。
 */
export const EN_NOINDEX_TEMPLATES: ReadonlyMap<string, RegExp> = new Map([
  ["/announcements/[slug]", /^\/announcements\/[^/]+$/],
  ["/problems/[id]", /^\/problems\/[0-9a-f]{16}$/],
]);

/**
 * 英語で出しているが索引させないパスか（完全一致の行かテンプレートに合う）
 *
 * @param path - ロケール非依存のパス
 */
export function isEnNoindex(path: string): boolean {
  if (EN_NOINDEX_PATHS.includes(path)) return true;
  return [...EN_NOINDEX_TEMPLATES.values()].some((pattern) =>
    pattern.test(path),
  );
}

/**
 * 移行で baseline から意図して変わる HTTP の応答（パス → 期待する応答）
 *
 * - `/en`・`/en/...` は移行前もルートが無く 404 だった。英語で公開した
 *   ページだけが 200 になり、未公開の英語は 404 + noindex のまま。`/en` は
 *   ゲストには英語の LP（ログイン済みは英語の dashboard へ rewrite する。認証の検査が見る）。
 *   baseline に載る英語の URL のうち、料金 `/en/plan` とお知らせの一覧
 *   `/en/announcements`（noindex。英訳の行が無い DB でも「まだ無い」の 200）も公開した
 * - `/ja` は移行前は 404。移行後は外部から来た `/ja/...` を接頭辞なしの日本語
 *   URL へ 307 で正規化する（`/ja` を公開 URL として出さないため）。日本語の
 *   正規の URL のリダイレクトではない
 */
export const BASELINE_HTTP_CHANGES: ReadonlyMap<
  string,
  { readonly status: number; readonly location?: string }
> = new Map([
  ["/en", { status: 200 }],
  ["/en/reference/score-table", { status: 200 }],
  ["/en/plan", { status: 200 }],
  ["/en/announcements", { status: 200 }],
  ["/ja", { status: 307, location: "/" }],
]);

/**
 * 移行前の robots.txt の Disallow（出現順）
 *
 * 英語の分類で robots.txt を一括で書き換えない（未公開の英語は proxy の 404 +
 * noindex で止め、Disallow で代用しない — Disallow したページはクロールされず
 * noindex も読まれない）。日本語の既存の除外はそのまま残す。
 */
export const BASELINE_ROBOTS_DISALLOW: readonly string[] = [
  "/admin",
  "/mypage",
  "/api",
  "/u/",
];

/**
 * 移行で robots.txt の Disallow に足した英語の行（出現順。baseline の行の後ろに並ぶ）
 *
 * 英語は noindex・認証ガード・404 を検索エンジンに読ませるため追加しない。
 * HTTP の監査は日本語の baseline の行だけが維持されることを期待する。
 */
export const EN_ROBOTS_DISALLOW_ADDITIONS: readonly string[] = [];

/**
 * 日本語で動的（要求ごとに描画）から静的生成へ移したことを認めるパス
 *
 * 移行で日本語の静的 / 動的は変えないのが原則で、変えてよいのはここに足した
 * パスだけ。例外はレッスンの目次 `/lessons` だけ — 英語の索引対象は静的生成が
 * 規約で、目次の公共部分（章の並び）は閲覧者に依らないため、日本語ごと静的にした
 * （本人の完了の印・`?rank=` の絞り込みはクライアントで付ける）。
 *
 * 1 本の一覧を build 監査の 2 つの台帳が同じ意味で読む（許可を台帳ごとに分けると、
 * 片方だけ足して片方が落ちる・片方だけ消し忘れる）:
 *
 * - 静的生成の台帳: 移行前に無かった日本語の静的ページとして現れてよい
 * - 動的ルートの台帳: 移行前は動的で、いまは動的でなくなってよい
 *
 * どちらの台帳でも、許可したのに移行が起きていない（いまも動的のまま・移行前から
 * 静的だった）パスは失敗にする（{@link matchStaticMigrations}）。許可が黙って
 * 空振りすると、意図した静的化が崩れても監査が通り、不要になった許可も残り続ける。
 *
 * 値は公開 URL のパスで、動的ルートの台帳ではルートのテンプレートと突き合わせる。
 * 動的セグメントを持たないページだけを載せる（両者が同じ文字列になるため）。
 */
export const ALLOWED_NEW_JA_STATIC: readonly string[] = ["/lessons"];

/**
 * ビルド時に日本語のページを 1 枚も作らず、要求時に生成してよいルート
 * （テンプレート → 当てるパスの形）
 *
 * `generateStaticParams` が日本語で 0 件のルートは、値の列挙が壊れて静的な URL が
 * 丸ごと消えた兆候なので、build 監査は失敗にする。例外は問題ページ
 * （`/problems/[id]`）だけ — ID は DB の行でビルド時に列挙せず、意図して空配列を
 * 返して最初の要求で生成する。動的（ƒ）にすると loading.tsx が要り、存在しない ID が
 * 200 のソフト 404 になるため、お知らせの詳細のような動的ルートにはしていない。
 *
 * 許可したのに 0 件でなくなった（動的に変わった・列挙するようになった）ルートも
 * 失敗にする（{@link matchStaticMigrations} と同じく、空振りした許可を残さない）。
 *
 * 移行の後に足したルートで、sitemap に載る問題は本日の問題として 1 日 1 件ずつ増え、
 * 非公開にすれば減る。移行前で固定した baseline とは件数も並びも一致しようが無いので、
 * 監査はこの形のパスを「ページの台帳の増加」（build）と「sitemap の baseline との
 * 比較」（build・HTTP）から外す。外すのは比較だけで、hreflang・重複・英語の混入はほかの URL と同じく見る。
 */
export const JA_ON_DEMAND_TEMPLATES: ReadonlyMap<string, RegExp> = new Map([
  ["/problems/[id]", /^\/problems\/[0-9a-f]{16}$/],
]);

/**
 * 要求時に生成するルートのパスか（{@link JA_ON_DEMAND_TEMPLATES} の形に合う）
 *
 * @param path - ロケール非依存のパス
 */
export function isJaOnDemand(path: string): boolean {
  return [...JA_ON_DEMAND_TEMPLATES.values()].some((pattern) =>
    pattern.test(path),
  );
}

/**
 * 動的 → 静的の移行を許可の一覧と突き合わせる
 *
 * 台帳の差分（移行前と比べて静的の側へ移ったパス）を、許可したものと許可して
 * いないものに分け、許可したのに差分に現れなかったものを返す。どちらも空なら合格。
 *
 * 要求時に生成するルートの許可（{@link JA_ON_DEMAND_TEMPLATES}）の突き合わせにも使う
 * （`moved` に 0 件だったテンプレート、`allowed` にその一覧を渡す）。
 *
 * @param moved - 静的の側へ移ったパス。静的生成の台帳では新たに静的生成された
 *   日本語のパス、動的ルートの台帳では移行前は動的でいまは動的でないテンプレート
 * @param allowed - 移行を認めるパス（既定は {@link ALLOWED_NEW_JA_STATIC}）
 * @returns `unexpected`: 許可に無い移行（昇順）。`unused`: 許可したのに移行が
 *   起きていないパス（昇順）
 */
export function matchStaticMigrations(
  moved: Iterable<string>,
  allowed: readonly string[] = ALLOWED_NEW_JA_STATIC,
): {
  readonly unexpected: readonly string[];
  readonly unused: readonly string[];
} {
  const movedSet = new Set(moved);
  const allowedSet = new Set(allowed);
  return {
    unexpected: [...movedSet].filter((path) => !allowedSet.has(path)).sort(),
    unused: [...allowedSet].filter((path) => !movedSet.has(path)).sort(),
  };
}

/**
 * ロケール非依存のパスを、その言語の本番の絶対 URL にする
 *
 * 既定の言語のトップは末尾スラッシュの無い origin、他の言語のトップは `/en`。
 *
 * @param path - ロケール非依存のパス
 * @param locale - 言語
 */
export function expectedUrl(path: string, locale: string): string {
  if (locale === DEFAULT_LOCALE) {
    return path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${path}`;
  }
  return `${SITE_ORIGIN}/${locale}${path === "/" ? "" : path}`;
}

/**
 * hreflang の期待値（言語キー → 本番の絶対 URL）
 *
 * 規則（HTML の `<link rel="alternate">` と sitemap の `<xhtml:link>` の両方）:
 *
 * - 索引させる言語だけを挙げる。404・未公開・noindex の相手は挙げない
 * - 両言語で索引させるページは `ja`・`en`・`x-default`。`x-default` は日本語
 * - 日本語だけで索引させるページは `ja` と `x-default`（片言語でも、実在する
 *   日本語と既定を出す。相手の言語が無いことを示す空の hreflang は出さない）
 * - 英語だけで索引させるページは `en` だけ（`x-default` は日本語に限る）
 * - どちらでも索引させないページは空
 *
 * @param path - ロケール非依存のパス
 * @param jaIndexable - 日本語で索引させるか
 * @param enIndexable - 英語で索引させるか
 */
export function expectedAlternates(
  path: string,
  jaIndexable: boolean,
  enIndexable: boolean,
): Readonly<Record<string, string>> {
  const alternates: Record<string, string> = {};
  if (jaIndexable) alternates.ja = expectedUrl(path, "ja");
  if (enIndexable) alternates.en = expectedUrl(path, "en");
  if (jaIndexable) alternates["x-default"] = expectedUrl(path, "ja");
  return alternates;
}

/**
 * 本番の絶対 URL を、言語とロケール非依存のパスに戻す
 *
 * 本番の origin でない URL は undefined。
 *
 * @param url - 絶対 URL
 */
export function parseSiteUrl(
  url: string,
): { readonly locale: string; readonly path: string } | undefined {
  if (url !== SITE_ORIGIN && !url.startsWith(`${SITE_ORIGIN}/`)) {
    return undefined;
  }
  const pathname = url.slice(SITE_ORIGIN.length) || "/";
  for (const locale of AUDIT_LOCALES) {
    if (locale === DEFAULT_LOCALE) continue;
    if (pathname === `/${locale}`) return { locale, path: "/" };
    if (pathname.startsWith(`/${locale}/`)) {
      return { locale, path: pathname.slice(locale.length + 1) };
    }
  }
  return { locale: DEFAULT_LOCALE, path: pathname };
}

/**
 * sitemap の掲載 URL を baseline と突き合わせる（HTTP 監査）
 *
 * 日本語は移行前と同じ集合を期待する。ただし問題ページ（{@link isJaOnDemand}）は
 * 本日の問題として日ごとに増減し、移行前で固定した baseline とは一致しようが無い
 * ので、日本語の URL に限って両側から外す（200・canonical・hreflang は呼び出し側が
 * ほかの URL と同じく実応答で見る）。英語は移行前に無いので baseline とは比べず、
 * 索引させないもの（英語の問題ページを含む）が載っていれば失敗にする。
 *
 * @param locs - いまの sitemap の掲載 URL（本番の絶対 URL）
 * @param baselineLocs - 移行前の sitemap の掲載 URL
 * @returns 失敗の理由（空なら合格）
 */
export function sitemapLocProblems(
  locs: readonly string[],
  baselineLocs: readonly string[],
): readonly string[] {
  const isCompared = (loc: string) => {
    const target = parseSiteUrl(loc);
    return target?.locale === DEFAULT_LOCALE && !isJaOnDemand(target.path);
  };
  const japanese = new Set(locs.filter(isCompared));
  const before = new Set(
    baselineLocs.filter((loc) => {
      const target = parseSiteUrl(loc);
      return target === undefined || !isJaOnDemand(target.path);
    }),
  );
  const notIndexableEnglish = locs.filter((loc) => {
    const target = parseSiteUrl(loc);
    return (
      target !== undefined &&
      target.locale !== DEFAULT_LOCALE &&
      !isEnIndexable(target.path)
    );
  });
  return [
    ...difference(before, japanese).map((loc) => `missing: ${loc}`),
    ...difference(japanese, before).map((loc) => `unexpected-ja: ${loc}`),
    ...notIndexableEnglish.map(
      (loc) => `英語の未公開 / noindex が載っている: ${loc}`,
    ),
  ];
}
