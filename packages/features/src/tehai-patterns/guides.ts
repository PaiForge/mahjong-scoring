import type { TehaiPatternKey } from "@mahjong-scoring/core";
import { EN_TRANSLATED_NAMESPACES } from "@mahjong-scoring/messages/translation-status";

import type { CurriculumChapterSlug } from "../curriculum/registry";
import type { SupportedLocale } from "../i18n/locales";

/**
 * 手牌パターンの解説ページのレジストリ
 * 手牌パターン解説レジストリ
 *
 * 答え合わせの注意書き（`tehaiPatterns.patterns.<key>.summary`）は 1〜2 文で、
 * なぜそうなるかまでは言えない。パターンごとに 1 ページを持ち、定義・例・
 * 網羅まで読める解説を置く。書いたパターンだけをここに載せ、目次（`/lessons`）・
 * sitemap・答え合わせからのリンクはここから引く（載っていないパターンは
 * リンクを出さない）。
 *
 * @design カリキュラムの章（`curriculum/registry.ts`）には入れない
 * 章は完了・進捗の分母・「次はここから」・級の前提・前後のリンクを持つ順路で、
 * 外す手段はコラム（背景の読み物。目次で一段弱く描く）しか無い。パターンの
 * 解説は順路でも背景でもなく、答え合わせで当たった形を調べに来る・好きな順に
 * 読むページなので、章と別の一覧にして `/lessons` の目次の末尾に並べる。
 * URL も章の slug と名前空間を分けて `/lessons/patterns/<key>` にする。
 *
 * @design キーは手牌パターンのキーそのもの
 * 判定（core の `TEHAI_PATTERN_KEYS`）・辞書（`tehaiPatterns.patterns.<key>`）と
 * 同じ文字列を URL に使い、変換の表を持たない。
 */
const TEHAI_PATTERN_GUIDE_REGISTRY = [
  {
    key: "pinfu-kuzure",
    /**
     * 公開日（ISO 8601 の日付、JST）。Article の `datePublished`・sitemap の
     * `lastmod`・ページ末の表示に使う。内容を大きく書き直した日だけ進める
     */
    publishedAt: "2026-12-20",
    /** あわせて読むレッスン（本文の下に行リンクで並べる順） */
    relatedLessons: ["pinfu-score", "menzen-mentsu-score", "machi-fu"],
  },
] as const satisfies readonly {
  readonly key: TehaiPatternKey;
  readonly publishedAt: string;
  readonly relatedLessons: readonly CurriculumChapterSlug[];
}[];

/** 解説ページを持つ手牌パターンのキー */
export type TehaiPatternGuideKey =
  (typeof TEHAI_PATTERN_GUIDE_REGISTRY)[number]["key"];

/** 手牌パターンの解説ページ 1 件 */
export interface TehaiPatternGuide {
  readonly key: TehaiPatternGuideKey;
  readonly publishedAt: string;
  readonly relatedLessons: readonly CurriculumChapterSlug[];
}

/** 解説ページの一覧（目次に並べる順） */
export const TEHAI_PATTERN_GUIDES: readonly TehaiPatternGuide[] =
  TEHAI_PATTERN_GUIDE_REGISTRY;

/** 解説ページの辞書の名前空間 */
const GUIDE_NAMESPACE = "tehaiPatternGuides";

/**
 * その言語の辞書で読める解説ページの一覧（目次に並べる順）
 * 言語別の解説ページ一覧
 *
 * アプリ（Expo）が、目次の一覧・答え合わせのリンク・お知らせのリンクの開き先を
 * 出し分けるのに使う。アプリは同梱の辞書をそのまま描くので、判定は辞書の
 * 翻訳の進み具合（英語は `EN_TRANSLATED_NAMESPACES`）で行う。辞書に無い言語では
 * 空を返し、訳して名前空間を完訳へ移せば何も書き換えずに現れる。
 *
 * web はこれを使わない。web の出し分けはルートの公開状態（`resolveNavTargetFor`）で、
 * 辞書が訳されていてもページを公開するまでは出さない。
 *
 * @param locale - アプリの言語
 */
export function tehaiPatternGuidesIn(
  locale: SupportedLocale,
): readonly TehaiPatternGuide[] {
  if (locale === "ja") return TEHAI_PATTERN_GUIDES;
  const translated: readonly string[] = EN_TRANSLATED_NAMESPACES;
  return translated.includes(GUIDE_NAMESPACE) ? TEHAI_PATTERN_GUIDES : [];
}

/** `/lessons` の目次で、解説ページの一覧に着地させるアンカー */
export const TEHAI_PATTERN_GUIDES_ANCHOR = "patterns";

/**
 * 手牌パターンが解説ページを持つか
 * 解説ページ有無判定
 *
 * @param key - 手牌パターンのキー
 */
export function isTehaiPatternGuideKey(
  key: TehaiPatternKey,
): key is TehaiPatternGuideKey {
  return TEHAI_PATTERN_GUIDES.some((guide) => guide.key === key);
}

/**
 * 解説ページのパスを返す
 * 解説ページパス
 *
 * @param key - 解説ページを持つ手牌パターンのキー
 */
export function tehaiPatternGuideHref(key: TehaiPatternGuideKey): string {
  return `/lessons/patterns/${key}`;
}

/**
 * 解説ページの定義を引く
 * 解説ページ取得
 *
 * @param key - 解説ページを持つ手牌パターンのキー
 */
export function tehaiPatternGuideOf(
  key: TehaiPatternGuideKey,
): TehaiPatternGuide {
  const guide = TEHAI_PATTERN_GUIDES.find((entry) => entry.key === key);
  if (guide === undefined) {
    throw new Error(`手牌パターンの解説ページが未登録です: ${key}`);
  }
  return guide;
}
