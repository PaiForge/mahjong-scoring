import { useId, useMemo } from "react";
import { useTranslations } from "use-intl";
import type {
  AgariTehaiPatternQuestion,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import { tileNameKey } from "../tiles/tile-name-key";
import {
  relatedPracticeFromAgari,
  relatedPracticeFromTenpai,
} from "./related-practice";

export type RelatedPracticeSource =
  | {
      readonly kind: "agari";
      readonly question: Readonly<AgariTehaiPatternQuestion>;
    }
  | {
      readonly kind: "tenpai";
      readonly question: Readonly<TenpaiScoreQuestion>;
    };

/** 注意書きを開いたときにだけマウントし、候補生成と翻訳をWeb・アプリで共有する。 */
export function useRelatedPracticeLinks(source: RelatedPracticeSource) {
  // 以前解いた同じ盤面へ進む場合も新しい練習にする。通常の戻る操作ではURLを保ち再開する。
  const attempt = useId();
  const forAttempt = (href: string) =>
    `${href}&attempt=${encodeURIComponent(attempt)}`;
  const t = useTranslations("tehaiPatterns");
  const common = useTranslations("common");
  const related = useMemo(
    () =>
      source.kind === "agari"
        ? relatedPracticeFromAgari(source.question)
        : relatedPracticeFromTenpai(source.question),
    [source.kind, source.question],
  );
  return {
    title: t(
      source.kind === "agari" ? "related.otherWaits" : "related.eachWait",
    ),
    description: t("related.description"),
    agari: related.agari.map(({ question, href }) => ({
      href: forAttempt(href),
      hai: question.agariHai,
      label: t("related.solveAgari", {
        tile: common(`tileNames.${tileNameKey(question.agariHai)}`),
        method: t(question.isTsumo ? "tsumo" : "ron"),
      }),
    })),
    tenpai: related.tenpaiHref
      ? { href: forAttempt(related.tenpaiHref), label: t("related.allWaits") }
      : undefined,
  };
}
