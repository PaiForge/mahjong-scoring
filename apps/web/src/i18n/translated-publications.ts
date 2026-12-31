import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";

import { localizedHref, splitHref } from "./public-path";

/**
 * 既定以外の言語で公開しているページ（許可リスト）
 * 翻訳公開表
 *
 * `route-policy.ts` の英語の分類の正本。日本語の分類（sitemap のレジストリを
 * 読む）と切り離して、クライアントのツリーからも読めるようにしてある。
 *
 * @design クライアントから読める軽い表として分ける
 * パンくず（クライアントのコンポーネントからも描かれる）とエラー境界
 * （`"use client"`）は、英語のページで「この段・このリンク先は英語で出しているか」を
 * 知りたい。`route-policy.ts` を直接 import すると、日本語の分類が読む sitemap の
 * レジストリ（教本・用語・段級位・料金）ごとクライアントの JS に載る（LP が読む
 * チャンクにも入っていた）。クライアントが要るのは既定以外の言語の許可リストだけ
 * なので、それをこのモジュールに置き、`route-policy.ts` もここを読む（判定を
 * 二重に持たない）。このモジュールに重いレジストリの import を足さない
 * （`client-bundle-boundaries.test.ts` がクライアントからの到達を検査する）。
 */

/**
 * ページの公開状態
 *
 * - `unpublished` — その言語では出していない。英語なら proxy が 404 を返す
 * - `published-noindex` — 出しているが索引させない。sitemap・hreflang に載せない
 *   （noindex 指定のページ、robots で除外したページ、認証フロー等を含む）
 * - `published-indexable` — 出して索引させる。canonical・sitemap・hreflang の対象
 */
export type Publication =
  "unpublished" | "published-noindex" | "published-indexable";

/** 既定（日本語）以外の対応言語 */
export type TranslatedLocale = Exclude<SupportedLocale, typeof DEFAULT_LOCALE>;

/**
 * 動的ルートのテンプレート 1 件の公開状態
 *
 * `template` は `app/[locale]` のディレクトリと同じ形（`/reference/glossary/[slug]`）、
 * `pattern` はそのテンプレートに合うロケール非依存のパス。
 */
interface TranslatedTemplate {
  readonly template: string;
  readonly pattern: RegExp;
  readonly publication: Publication;
}

/** 1 言語の許可リスト（完全一致の行と、動的ルートのテンプレート） */
interface TranslatedPublicationTable {
  readonly paths: ReadonlyMap<string, Publication>;
  readonly templates: readonly TranslatedTemplate[];
}

/**
 * 英語で公開するレッスンの章（`/lessons/<slug>`）
 *
 * 目次に載る 20 章すべて。はじめに（`about-this-app`）はアプリの使い方
 * （練習・チャレンジ・道場の画面の紹介）の章で、紹介する画面が英語で未公開の
 * 間は外していた。練習・昇級試験・道場を英語で出すのと一緒に公開した
 * （本文から練習へのリンクは英語の練習を指す）。
 *
 * 章の確認問題・完了も英語で出す（ログインが要る部分は、英語で公開している
 * ログイン・登録の画面へ案内する）。
 *
 * クライアントからも読む表なので、カリキュラムのレジストリを import せず
 * 文字列で持つ。レジストリとの食い違い（章の改名・追加）は
 * `translated-publications.test.ts` が落とす。
 */
const EN_LESSON_PATHS = [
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
] as const;

/**
 * 英語で公開するチャレンジ型の練習（昇級試験を含む）の説明ページ
 *
 * 練習のレジストリ（`PRACTICE_MENU_REGISTRY`）の 17 件の `practiceHref(slug)` と
 * 同じ並び。練習 11 種は `/practice/<slug>`、昇級試験 6 種はレジストリの
 * `basePath`（`/exam/<級>`）。この表はクライアントからも読むので、レジストリを
 * import せず文字列で持つ（レジストリは練習の生成・判定まで引き込む）。
 * レジストリとの食い違い（練習の追加・改名・`basePath` の変更）は
 * `translated-publications.test.ts` が落とす。
 *
 * 説明ページは索引させ、配下の play / training / result は索引させない
 * （{@link PRACTICE_SUBPAGES}）。日本語と同じ分類。
 */
const EN_PRACTICE_MENU_PATHS = [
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
] as const;

/** チャレンジ型の練習の、説明ページ配下の画面（どれも閲覧者ごとの内容で noindex） */
const PRACTICE_SUBPAGES = ["play", "training", "result"] as const;

/**
 * 英語で公開する、終わりの無い練習（和了形・聴牌形の点数計算）の設定ページ
 *
 * 設定ページは索引させ、`/play` は索引させない（日本語と同じ分類）。
 */
const EN_ENDLESS_PRACTICE_PATHS = [
  "/practice/agari-score",
  "/practice/tenpai-score",
] as const;

/**
 * 英語で出すが索引させない会員の画面（認証・ダッシュボード・マイページ・設定）
 *
 * どれも閲覧者ごとの内容（ログイン状態・本人の記録・端末の設定）で動的のまま
 * 出し、英語では `robotsForPublication(path, locale)` が noindex を付ける。
 * 日本語の robots（認証・設定は meta 無し、マイページは `createPrivateMetadata` の
 * noindex）は変えない — 日本語の認証ページに meta noindex を足すのは既存の
 * 出力の変更になる。英語のマイページは noindex を読ませるためクロールを許可する。
 */
const EN_MEMBER_PATHS = [
  // 認証フロー・BAN 通知
  "/sign-in",
  "/sign-up",
  "/sign-up/verify-email",
  "/forgot-password",
  "/reset-password",
  "/banned",
  // ログイン済みトップの実体（ログイン済みの `/en` を proxy がここへ rewrite する）
  "/dashboard",
  // マイページ（要ログイン）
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
  // 個人設定
  "/preferences",
  "/preferences/yaku-order",
] as const;

/**
 * 英語で公開する法務・運営情報とお問い合わせの入力（索引させる）
 *
 * 利用規約・プライバシーポリシー・特定商取引法に基づく表記・運営者情報・
 * お問い合わせの入力ページ。どれも日本語で索引対象かつ静的生成のページで、
 * 英語も同じ分類にする。規約類の英語は参考訳で、正文は日本語版（ページが
 * 日本語の同じページへの案内を出す）。お問い合わせの確認・完了は日本語と同じく
 * 索引させない（{@link EN_CONTACT_FLOW_PATHS}）。
 */
const EN_LEGAL_PATHS = [
  "/terms",
  "/privacy",
  "/tokushoho",
  "/company",
  "/contact",
] as const;

/**
 * 英語で公開するお問い合わせの確認・完了（索引させない）
 *
 * 入力の内容（query）を表示する確認と、送信後の完了。日本語でも noindex。
 */
const EN_CONTACT_FLOW_PATHS = ["/contact/confirm", "/contact/success"] as const;

/**
 * 言語ごとの公開ページ（許可リスト）
 *
 * ここに無いパスはその言語では `unpublished`。英語のページを公開するときは、
 * そのページの英語の本文・metadata が揃っていることを確かめてから足す
 * （依存する名前空間が完訳であることは `publication-gate.test.ts` が検査する）。
 *
 * 英語で公開するのは次の公開単位。
 *
 * `published-indexable`（静的生成・sitemap・hreflang の対象）:
 *
 * - トップ（LP）`/`
 * - レッスンの目次 `/lessons` と 20 章（{@link EN_LESSON_PATHS}。はじめにを含む）
 * - 早見表のハブ `/reference`・役一覧 `/reference/yaku`・用語集の一覧
 *   `/reference/glossary`・点数表 `/reference/score-table`
 * - 用語のページ `/reference/glossary/[slug]`（テンプレート）
 * - 練習の一覧 `/practice`、練習 11 種と昇級試験 6 種の説明ページ
 *   （{@link EN_PRACTICE_MENU_PATHS}）、和了形・聴牌形の設定ページ
 *   （{@link EN_ENDLESS_PRACTICE_PATHS}）
 * - はじめ方 `/getting-started`、体験 `/try/agari-score`・`/try/mentsu-fu`、
 *   点数計算のデモ `/reference/demo`
 * - 法務・運営情報（利用規約 `/terms`・プライバシーポリシー `/privacy`・特商法の表記
 *   `/tokushoho`・運営者情報 `/company`）とお問い合わせの入力 `/contact`
 *   （{@link EN_LEGAL_PATHS}）、料金 `/plan`
 *
 * `published-noindex`（出すが sitemap・hreflang に載せない）:
 *
 * - 練習・昇級試験の play / training / result（{@link PRACTICE_SUBPAGES}）と、
 *   和了形・聴牌形の `/play`
 * - 道場 `/dojo` と段級位の詳細 `/dojo/ranks/[slug]`（テンプレート）
 * - 会員の画面 19 ページ（{@link EN_MEMBER_PATHS}）: 認証（ログイン・登録・
 *   メール確認待ち・パスワードの再設定・BAN 通知）・ダッシュボード・マイページ・設定
 * - お問い合わせの確認・完了（{@link EN_CONTACT_FLOW_PATHS}）
 * - お知らせの一覧 `/announcements` と詳細 `/announcements/[slug]`（テンプレート）
 * - 本日の問題 `/daily-problem`・三麻の `/daily-problem/sanma`（日付で中身が変わる動的ページ。日本語でも noindex）
 * - 問題ページ `/problems/[id]`（テンプレート。保存した問題 1 問の公開 URL）
 *
 * @design 索引させるのは「日本語で索引対象かつ静的」なページだけ
 * 英語の索引対象は、クローラーが見る初期 HTML を静的生成で返すのが規約。道場の
 * 2 ページは日本語では索引対象だが、cookie を読み閲覧者の段級位・完了で中身が
 * 変わる動的ページで、この規約に合わない。`/lessons` のように公共部分だけを
 * 静的にして本人の状態をクライアントで後付けする案は、道場の中身の大半が閲覧者に
 * 依るため見合わない。そこで道場は英語では noindex で出し、英語の検索の受け皿は
 * 練習の説明ページが担う。play / training / result は日本語でも noindex で、
 * 閲覧者ごとの内容（多くは動的）なので英語も noindex（静的である必要は無い）。
 *
 * @design 会員の画面は英語で出すが索引させない
 * 練習と試験はゲストが登録なしで回せる学習の輪で、先にここまでを英語にした。
 * 続いて会員の画面（認証・レッスンの確認問題と完了・ダッシュボード・マイページ・
 * 設定）を英語にした。機能の画面は検索流入の受け皿ではないので、すべて
 * `published-noindex`（動的のまま。sitemap・hreflang に載せない）。英語の noindex は
 * `robotsForPublication(path, locale)` で付け、日本語の robots は変えない。
 *
 * @design 法務・お問い合わせ・料金は英語で出して索引させる
 * 規約類・運営者情報・お問い合わせの入力・料金は、日本語で索引対象かつ静的生成の
 * ページで、英語も同じ分類（`published-indexable`）にする。英語の購入の流れ
 * （`/en/plan` → Checkout → `/en/mypage/plan`）を英語のまま通すために、料金と
 * 特商法の表記・規約を一緒に出す。規約類の英語は参考訳で、正文は日本語版。
 * 訳文は事業者のレビューを経てから本番に出す（ここに行を足したブランチを本番へ
 * 入れることが公開の承認になる）。
 *
 * @design お知らせは英語で出すが索引させず、日本語へ fallback しない
 * お知らせの英語は、英語で書いて公開した行だけを出す（一覧は英語の行だけを数えて
 * 並べ、詳細は英語の行が無い slug を 404 にする。日本語の本文を英語の URL で
 * 出さない）。英訳のお知らせはまだ少なく検索の受け皿にならないうえ、索引対象は
 * 静的生成が規約で、一覧は `?page=` のページ送り・詳細は DB 由来のため、静的に
 * するにはページ送りをパスに移し、全言語の公開 slug をビルド時に引く変更が要る。
 * 日本語の動的 / 静的の分類を変えずに済む noindex（動的のまま）を採った。英訳の
 * お知らせが増えて索引させたくなったら、静的化と sitemap の言語ごとの列挙を
 * 一緒に足す。詳細はテンプレート（`/announcements/[slug]`）で持ち、形は日本語の
 * 索引対象の判定（`route-policy.ts` の `JA_INDEXABLE_PATTERNS`）と同じ。
 *
 * @design 問題ページは英語で出すが索引させない
 * 問題ページの ID は DB の行で、ビルド時に列挙できない。英語で索引させるページは
 * 静的生成が要る（お知らせの詳細と同じ扱い）ので、英語は noindex で出し、sitemap・
 * hreflang に載せない。日本語で索引させるのも本日の問題として出した問題だけで、
 * その判断はページが行う（`route-policy.ts` の `JA_INDEXABLE_PATTERNS`）。形は
 * 日本語と同じ小文字の 16 進 16 桁だけを通し、合わないパスは proxy が 404 にする。
 *
 * @design ランキング・公開プロフィールは英語で出さない
 * ランキングと公開プロフィールは他の利用者の自由入力を見せる画面で、英語では
 * 提供しない。英語のページから未公開の画面への導線は「日本語のみ」の印付きで
 * 日本語のページへ送る（`(user)/_components/_lib/locale-nav-target.ts`）。
 *
 * @design 用語のページはテンプレートで持つ
 * 用語 64 件を 1 行ずつ並べると、用語を足したときに許可リストが黙って腐る。
 * かといって用語のレジストリをここで import すると、この表を読むクライアントの
 * JS（パンくず・エラー境界）にレジストリが載る。そこでテンプレートの正規表現だけを
 * 持ち、具体的なパスの列挙は `route-policy.ts` の `EN_PUBLISHED_PATHS` が
 * 用語のレジストリで展開する。テンプレートは「その語の英語の辞書が揃っていること」を
 * 保証しないが、`glossary` 名前空間は完訳でしか英語の辞書に束ねられず
 * （`translation-status.ts`）、slug の実在はページの `dynamicParams = false` と
 * 用語の静的生成が守る。
 *
 * テンプレートは slug の形（英小文字で始まる英数字とハイフン）だけを見る。形に
 * 合わないパス（`/reference/glossary/__unknown__`）は `unpublished` で、proxy が
 * 404 にする。形に合っても slug がレジストリに無いパス
 * （`/reference/glossary/unknown-term`）は、ここでは `published-indexable` を返す。
 * proxy は許可リストしか見ないのでその英語 URL を通し、ページの
 * `dynamicParams = false` が 404（noindex）にする。日本語の未知の語を proxy が
 * レジストリで弾くのは内部の `/ja` への rewrite と重なると 500 になるためで、
 * 英語の URL は rewrite しないので同じ問題は起きない（HTTP 監査の
 * `scripts/seo-audit/http.ts` が実応答の 404 を確かめる）。
 *
 * 段級位の詳細 `/dojo/ranks/[slug]` も同じ理由でテンプレートで持つ（段級位の
 * レジストリはクライアントに載せない。展開は `route-policy.ts` が `RANK_SLUGS` で
 * 行う）。形に合わない slug は proxy の 404、形に合うが無い段級位はページの 404。
 *
 * お知らせの詳細 `/announcements/[slug]` は DB 由来で slug の形を決められないので、
 * 日本語と同じく「区切りを含まない 1 段」をすべて通す。英語の行が無い slug
 * （`/announcements/__audit_unknown__` を含む）はページが 404 にする。noindex なので
 * 具体的なパスへは展開しない（`route-policy.ts` の `TEMPLATE_EXPANSIONS` は空）。
 */
const TRANSLATED_PUBLICATIONS: Readonly<
  Record<TranslatedLocale, TranslatedPublicationTable>
> = {
  en: {
    paths: new Map<string, Publication>([
      ["/", "published-indexable"],
      ["/lessons", "published-indexable"],
      ...EN_LESSON_PATHS.map((path) => [path, "published-indexable"] as const),
      ["/reference", "published-indexable"],
      ["/reference/yaku", "published-indexable"],
      ["/reference/glossary", "published-indexable"],
      ["/reference/score-table", "published-indexable"],
      ["/practice", "published-indexable"],
      ...EN_PRACTICE_MENU_PATHS.map(
        (path) => [path, "published-indexable"] as const,
      ),
      ...EN_ENDLESS_PRACTICE_PATHS.map(
        (path) => [path, "published-indexable"] as const,
      ),
      ["/getting-started", "published-indexable"],
      ["/try/agari-score", "published-indexable"],
      ["/try/mentsu-fu", "published-indexable"],
      ["/reference/demo", "published-indexable"],
      ...EN_LEGAL_PATHS.map((path) => [path, "published-indexable"] as const),
      ["/plan", "published-indexable"],
      ...EN_PRACTICE_MENU_PATHS.flatMap((path) =>
        PRACTICE_SUBPAGES.map(
          (subpage) => [`${path}/${subpage}`, "published-noindex"] as const,
        ),
      ),
      ...EN_ENDLESS_PRACTICE_PATHS.map(
        (path) => [`${path}/play`, "published-noindex"] as const,
      ),
      ["/dojo", "published-noindex"],
      ...EN_MEMBER_PATHS.map((path) => [path, "published-noindex"] as const),
      ...EN_CONTACT_FLOW_PATHS.map(
        (path) => [path, "published-noindex"] as const,
      ),
      ["/announcements", "published-noindex"],
      ["/daily-problem", "published-noindex"],
      ["/daily-problem/sanma", "published-noindex"],
    ]),
    templates: [
      {
        template: "/reference/glossary/[slug]",
        pattern: /^\/reference\/glossary\/[a-z][a-z0-9-]*$/,
        publication: "published-indexable",
      },
      {
        template: "/dojo/ranks/[slug]",
        pattern: /^\/dojo\/ranks\/[a-z][a-z0-9-]*$/,
        publication: "published-noindex",
      },
      {
        template: "/announcements/[slug]",
        pattern: /^\/announcements\/[^/]+$/,
        publication: "published-noindex",
      },
      {
        template: "/problems/[id]",
        pattern: /^\/problems\/[0-9a-f]{16}$/,
        publication: "published-noindex",
      },
    ],
  },
};

/**
 * 既定以外の言語での公開状態を返す
 * 翻訳公開状態取得
 *
 * query・hash は落としてから判定する。完全一致の行を先に引き、無ければ
 * 動的ルートのテンプレートに当てる。
 *
 * @param path - ロケール非依存のパス
 * @param locale - 既定以外の言語
 */
export function getTranslatedPublication(
  path: string,
  locale: TranslatedLocale,
): Publication {
  const { pathname } = splitHref(path);
  const table = TRANSLATED_PUBLICATIONS[locale];
  const exact = table.paths.get(pathname);
  if (exact !== undefined) return exact;
  return (
    table.templates.find(({ pattern }) => pattern.test(pathname))
      ?.publication ?? "unpublished"
  );
}

/**
 * その言語で公開している完全一致のパスの一覧
 *
 * 動的ルートのテンプレート（{@link translatedPublishedTemplates}）は含まない。
 * テンプレートを具体的なパスへ展開した全体の一覧は `route-policy.ts` の
 * `EN_PUBLISHED_PATHS`（展開にレジストリを読むので、このモジュールでは持たない）。
 *
 * @param locale - 既定以外の言語
 */
export function translatedPublishedPaths(
  locale: TranslatedLocale,
): readonly string[] {
  return [...TRANSLATED_PUBLICATIONS[locale].paths.keys()];
}

/**
 * その言語で公開している動的ルートのテンプレート（`/reference/glossary/[slug]`）
 *
 * @param locale - 既定以外の言語
 */
export function translatedPublishedTemplates(
  locale: TranslatedLocale,
): readonly string[] {
  return TRANSLATED_PUBLICATIONS[locale].templates.map(
    ({ template }) => template,
  );
}

/**
 * パスが合う公開テンプレートを返す（完全一致の行・どのテンプレートにも合わなければ undefined）
 * 公開テンプレート照合
 *
 * 具体的なパス（`/reference/glossary/jantou`）を、公開の単位（ルートの依存名前空間の
 * 表・page.tsx の実在）と突き合わせるときに使う。query・hash は落としてから判定する。
 *
 * @param path - ロケール非依存のパス
 * @param locale - 既定以外の言語
 */
export function translatedTemplateOf(
  path: string,
  locale: TranslatedLocale,
): string | undefined {
  const { pathname } = splitHref(path);
  const table = TRANSLATED_PUBLICATIONS[locale];
  if (table.paths.has(pathname)) return undefined;
  return table.templates.find(({ pattern }) => pattern.test(pathname))
    ?.template;
}

/**
 * その言語のトップへの href（その言語のトップが未公開なら日本語のトップ）
 * 公開トップhref
 *
 * エラー境界・404 の「ホームへ戻る」に使う。404 から 404 へ案内しないため、
 * 未公開の言語のトップへは向けない（英語のトップ `/en` は公開しているので
 * `/en` を指す）。日本語のトップは常に公開している。
 *
 * @param locale - 今のページの言語
 */
export function publishedHomeHref(locale: SupportedLocale): string {
  return clientNavTarget("/", locale).href;
}

/**
 * クライアントの部品が張るリンクの先を、今のページの言語に合わせる
 * リンク先解決（クライアント）
 *
 * サーバーの `resolveNavTargetFor`（`locale-nav-target.ts`）と同じ規則を、
 * クライアントから読める軽い公開状態の表（このファイル）で引く版。クライアントの
 * 木の奥にある部品（練習の無料枠のペイウォール・残り回数・手牌の設定へのリンク、
 * 用語リンクとモーダル、点数表の切り上げ満貫の注記、エラー境界の戻り先）は、
 * サーバーの親から `NavTarget` を props で受け取るには何段も貫く必要があるため、
 * ここで自分で解く。`route-policy.ts` は sitemap のレジストリを読み込むので
 * クライアントから import しない。
 *
 * - 既定の言語（日本語）では入力をそのまま返す（日本語のリンクを 1 本も動かさない）
 * - その言語で公開しているページならその言語の href（query・hash は残す）
 * - 未公開なら日本語の href のまま `crossLocale: true`（英語の存在しない URL を
 *   作らない）。描く側は `LocaleNavLink`（素の `<a hrefLang="ja">`）と
 *   `JapaneseOnlyMark` で「日本語のみ」と明示する
 *
 * @param path - ロケール非依存の href（query・hash を含んでよい）
 * @param locale - リンクを置くページの言語
 */
export function clientNavTarget(
  path: string,
  locale: SupportedLocale,
): NavTarget {
  if (locale === DEFAULT_LOCALE) return { href: path, crossLocale: false };
  if (
    getTranslatedPublication(splitHref(path).pathname, locale) === "unpublished"
  )
    return { href: path, crossLocale: true };
  return { href: localizedHref(path, locale), crossLocale: false };
}
