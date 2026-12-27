import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { stripTermMarkup } from "@mahjong-scoring/features/glossary/term-markup";
import type { TehaiPatternGuideKey } from "@mahjong-scoring/features/tehai-patterns/guides";

import { TehaiPatternGuideMembersDigest } from "./tehai-pattern-guide-members-part";

/**
 * 手牌パターンの解説の要点（答え合わせから開くモーダルの中身）
 * 手牌パターン解説の要点
 *
 * 解説ページの本文から、その場で確かめれば足りる部分だけを抜く。盤面の上の
 * モーダルに出すので短く保ち、全文はモーダルの「解説ページを見る」に任せる。
 * 解説を足したら、ここにその形の要点を足す（型が全キーを要求する）。
 *
 * 用語のマークアップは解いて地の文にする。用語のリンクを残すと、解説の
 * モーダルの上に用語のモーダルが重なる。
 */
const DIGESTS: Readonly<
  Record<TehaiPatternGuideKey, () => Promise<ReactNode>>
> = {
  // 定義と「ツモ 30 符・ロン 40 符」の結論。その根拠の表は会員にだけ、開いたときに取って添える
  "pinfu-kuzure": async () => {
    const t = await getTranslations("tehaiPatternGuides.pages.pinfu-kuzure");
    return (
      <>
        <p>{stripTermMarkup(t("definitionBody1"))}</p>
        <p className="whitespace-pre-line">
          {stripTermMarkup(t("definitionBody2"))}
        </p>
        <TehaiPatternGuideMembersDigest patternKey="pinfu-kuzure" />
      </>
    );
  },
};

/**
 * その形の解説の要点を描く
 *
 * @param key - 解説ページを持つ手牌パターンのキー
 */
export function tehaiPatternGuideDigest(
  key: TehaiPatternGuideKey,
): Promise<ReactNode> {
  return DIGESTS[key]();
}
