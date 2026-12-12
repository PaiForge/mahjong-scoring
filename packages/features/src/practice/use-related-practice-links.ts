import { useId, useMemo } from "react";
import { useTranslations } from "use-intl";
import type {
  AgariTehaiPatternQuestion,
  HaiKindId,
  Tehai,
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

/**
 * 1 問だけ解く関連問題のカード
 *
 * カードは行き先の盤面（手牌・和了牌・ツモかロンか）を小さく描き、その下に
 * 何を解くか（`label`）と行き先の練習の名前（`practiceName`）を添える。
 */
export interface RelatedAgariPracticeCard {
  readonly href: string;
  readonly tehai: Tehai;
  readonly hai: HaiKindId;
  /** 和了牌の上に添える「ツモ」「ロン」 */
  readonly agariLabel: string;
  readonly label: string;
  readonly practiceName: string;
}

/**
 * 待ちをまとめて解く関連問題のカード（聴牌形の点数計算へ移る）
 *
 * 和了牌を持たない 13 枚の手牌と、その手の待ちを描く。押すと別の練習へ移る
 * ことを、盤面の形（和了牌の代わりに待ちの並び）と練習の名前で示す。
 */
export interface RelatedTenpaiPracticeCard {
  readonly href: string;
  readonly tehai: Tehai;
  readonly waits: readonly HaiKindId[];
  readonly waitsLabel: string;
  readonly label: string;
  readonly practiceName: string;
}

/** 注意書きを開いたときにだけマウントし、候補生成と翻訳をWeb・アプリで共有する。 */
export function useRelatedPracticeLinks(source: RelatedPracticeSource) {
  // 以前解いた同じ盤面へ進む場合も新しい練習にする。通常の戻る操作ではURLを保ち再開する。
  const attempt = useId();
  const forAttempt = (href: string) =>
    `${href}&attempt=${encodeURIComponent(attempt)}`;
  const t = useTranslations("tehaiPatterns");
  const tPractice = useTranslations("practice");
  const common = useTranslations("common");
  const related = useMemo(
    () =>
      source.kind === "agari"
        ? relatedPracticeFromAgari(source.question)
        : relatedPracticeFromTenpai(source.question),
    [source.kind, source.question],
  );
  const agari: readonly RelatedAgariPracticeCard[] = related.agari.map(
    ({ question, href }) => {
      const method = t(question.isTsumo ? "tsumo" : "ron");
      return {
        href: forAttempt(href),
        tehai: question.tehai,
        hai: question.agariHai,
        agariLabel: method,
        label: t("related.solveAgari", {
          tile: common(`tileNames.${tileNameKey(question.agariHai)}`),
          method,
        }),
        practiceName: tPractice("agariScoreBanner.title"),
      };
    },
  );
  const tenpai: RelatedTenpaiPracticeCard | undefined =
    related.tenpaiHref !== undefined && related.tenpaiQuestion !== undefined
      ? {
          href: forAttempt(related.tenpaiHref),
          tehai: related.tenpaiQuestion.tehai,
          waits: related.tenpaiQuestion.waits.map((wait) => wait.agariHai),
          waitsLabel: t("related.waits"),
          label: t("related.allWaits"),
          practiceName: tPractice("tenpaiScoreBanner.title"),
        }
      : undefined;
  return { heading: t("related.heading"), agari, tenpai };
}
