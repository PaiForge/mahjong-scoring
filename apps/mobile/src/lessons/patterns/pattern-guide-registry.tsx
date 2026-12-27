import type { ReactNode } from "react";
import type { CurriculumChapterSlug } from "@mahjong-scoring/features/curriculum/registry";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  tehaiPatternGuidesIn,
  type TehaiPatternGuideKey,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import {
  PinfuKuzureDigest,
  PinfuKuzureGuide,
  PinfuKuzureGuideMembersPart,
  PinfuKuzureGuideTeaser,
  usePinfuKuzureMembersContents,
} from "./pinfu-kuzure-guide";

/** アプリの解説 1 件（本文・要点と、あわせて読むレッスン） */
interface TehaiPatternGuideContent {
  /** 解説の画面に出す本文のうち、誰でも読める前半 */
  readonly render: () => ReactNode;
  /** 本文のうち会員だけが読める後半（画面が `MembersOnlyGate` で包む） */
  readonly renderMembersPart: () => ReactNode;
  /** 後半の冒頭のうち、ゲストにも薄れて終わる形で見せる部分 */
  readonly renderTeaser: () => ReactNode;
  /** 後半に残っている内容の名前（hook。ゲストへの案内に並べる） */
  readonly useMembersContents: () => readonly string[];
  /**
   * 答え合わせから開くシートに出す要点。その場で確かめれば足りる部分だけを
   * 本文から抜き、短く保つ（全文はシートの「解説ページを見る」に任せる）
   */
  readonly renderDigest: () => ReactNode;
  /** 本文の下に行リンクで並べるレッスン（web の同じページと同じ並び） */
  readonly relatedLessons: readonly CurriculumChapterSlug[];
}

/**
 * 手牌パターンのキー → 解説の本文
 * 手牌パターン解説本文レジストリ
 *
 * どの形が解説を持つかは features の `TEHAI_PATTERN_GUIDES` が持ち、ここは
 * その全件の本文を持つ（`Record` なので、features に解説を足したらここに本文を
 * 書くまで型検査が通らない。web だけ先に出してアプリの画面が欠けることが無い）。
 */
const TEHAI_PATTERN_GUIDE_CONTENTS: Readonly<
  Record<TehaiPatternGuideKey, TehaiPatternGuideContent>
> = {
  "pinfu-kuzure": {
    render: () => <PinfuKuzureGuide />,
    renderMembersPart: () => <PinfuKuzureGuideMembersPart />,
    renderTeaser: () => <PinfuKuzureGuideTeaser />,
    useMembersContents: usePinfuKuzureMembersContents,
    renderDigest: () => <PinfuKuzureDigest />,
    relatedLessons: ["pinfu-score", "menzen-mentsu-score", "machi-fu"],
  },
};

/**
 * その言語で読める解説を引く（解説を持たない形・辞書の無い言語なら undefined）
 * 手牌パターン解説取得
 *
 * 目次の一覧・答え合わせのリンク・解説の画面・お知らせのリンクの開き先が、
 * 同じ判定（features の `tehaiPatternGuidesIn`）で出し分ける。辞書は日本語にしか
 * 無いので、英語の端末ではどの形にも undefined を返す — 辞書に無いキーを引くと、
 * 画面に辞書キーがそのまま出る。
 *
 * @param key - ルートの値や手牌パターンのキー（未検証でよい）
 * @param locale - アプリの言語（`useAppLocale()`）
 */
export function tehaiPatternGuideContent(
  key: string | undefined,
  locale: SupportedLocale,
):
  | (TehaiPatternGuideContent & { readonly key: TehaiPatternGuideKey })
  | undefined {
  const guide = tehaiPatternGuidesIn(locale).find((entry) => entry.key === key);
  return guide === undefined
    ? undefined
    : { key: guide.key, ...TEHAI_PATTERN_GUIDE_CONTENTS[guide.key] };
}
