"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { FuDetail, ScoreQuestion } from "@mahjong-scoring/core";
import {
  buildScoreResultBreakdownSections,
  labelScoreResultBreakdownItems,
  type ScoreResultBreakdownTab,
} from "@mahjong-scoring/features/results/score-result-display";
import type { BreakdownPanelSection } from "../../_components/breakdown-panel";
import { ResultBreakdownTable } from "./result-breakdown-table";

/**
 * 翻数・符の内訳の切り替え（{@link ScoreResultBreakdownTab}）を、展開エリア
 * （`BreakdownPanel`）の区画に組む
 * 内訳の区画
 *
 * 見出しは「翻数 3翻」「符 40符」のように正解の値を添える。内訳の答えの値を
 * 押すと点数表を正解のセルで開き、役の名前を押すと役一覧をその役で開く。
 *
 * スマホ幅では区画を展開エリアにまとめず、押した行のすぐ下にその内訳だけを
 * 開く（`placement: "row"`）。行が見出しを兼ね、行の正解の値と同じになる合計は
 * 出さず、点数表は点数の行が開くので内訳の値からは開かない
 * （{@link ResultBreakdownTable} の `totals`）。
 *
 * 行の文言は今の言語の辞書で引く（役名は `yakuNames`、符の理由は
 * `challenge.fuBreakdown`）。引き方はアプリと共有の
 * {@link labelScoreResultBreakdownItems} にある。
 */
export function useResultBreakdownSections({
  tabs,
  answer,
  hanDisplay,
  onOpenScoreTable,
  onOpenYakuList,
  fuDetails,
  fuPractice,
  placement = "panel",
}: {
  readonly tabs: readonly ScoreResultBreakdownTab[];
  readonly answer: Pick<ScoreQuestion["answer"], "han" | "fu">;
  readonly hanDisplay: (han: number) => string;
  /** 内訳の答えの値から点数表を開く（`placement: "panel"` のときだけ使う） */
  readonly onOpenScoreTable?: () => void;
  readonly onOpenYakuList: (yakuName?: string) => void;
  /** 出題の符の内訳（符の行の文言を辞書で引き直すため） */
  readonly fuDetails?: readonly FuDetail[];
  /** 符の内訳の表の下に置くもの（合計符・待ちの形の練習の入口） */
  readonly fuPractice?: ReactNode;
  /**
   * 内訳を置く場所（既定 `panel`）。`panel` は表の下の展開エリア（デスクトップ幅）、
   * `row` は押した行のすぐ下（スマホ幅）
   */
  readonly placement?: "panel" | "row";
}): readonly BreakdownPanelSection[] {
  const t = useTranslations("agariScore");
  const tYakuNames = useTranslations("yakuNames");
  const tFuReason = useTranslations("challenge.fuBreakdown");
  return buildScoreResultBreakdownSections(tabs, answer, hanDisplay, t).map(
    ({ kind, tabLabel, table }): BreakdownPanelSection => ({
      kind,
      tabLabel,
      content: (
        <>
          <ResultBreakdownTable
            items={labelScoreResultBreakdownItems(
              kind,
              table.items,
              fuDetails,
              {
                tYakuNames,
                tFuReason,
              },
            )}
            total={table.total}
            suffix={table.suffix}
            roundedTotal={table.roundedTotal}
            totals={placement === "row" ? "whenRounded" : "always"}
            onOpenScoreTable={
              placement === "row" ? undefined : onOpenScoreTable
            }
            onOpenYakuList={table.opensYakuList ? onOpenYakuList : undefined}
          />
          {kind === "fu" && fuPractice}
        </>
      ),
    }),
  );
}
