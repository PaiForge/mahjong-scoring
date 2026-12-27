"use client";

import { useTranslations } from "next-intl";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import { useBreakdownPanelState } from "@mahjong-scoring/features/results/use-breakdown-panel-state";
import { ReferenceLinkButton } from "@/app/[locale]/(user)/_components/reference-link-button";
import { TableIcon } from "@/app/[locale]/(user)/_components/icons/table-icon";
import { BreakdownPanel } from "../../_components/breakdown-panel";
import { FuRow, HanRow, ScoreRow, YakuRow } from "./result-display-rows";
import type { ResultLayoutProps } from "./result-layout-props";
import { ResultTableFrame } from "./result-table-frame";
import { useResultBreakdownSections } from "./use-result-breakdown-sections";

/**
 * デスクトップ幅の答え合わせ（「項目 / あなたの回答 / 正解」の 3 列の表）
 * 結果表示の表の形
 *
 * 翻数・符の内訳は表の行の間に挟まず、表の下の 1 つの展開エリア
 * （{@link BreakdownPanel}）にまとめる。開いたときは間違えたほうの内訳を選ぶ。
 * 内訳の答えの値（翻数の合計・符）は押すと正解のセルをハイライトした点数表を
 * 開き、内訳の下には点数の行と同じ「点数表を確認」を添える。
 *
 * 正解の列の翻数・符の値は、押すと内訳をその内訳で開く（もう一度押すと畳む）。
 * そのため内訳の開閉の状態はこの部品が持ち、パネルへ渡す。
 *
 * スマホ幅では行ごとに開閉する一覧（`ResultListLayout`）に替わる。
 */
export function ResultTableLayout({
  embedded,
  requireYaku,
  view,
  rows,
  answer,
  fuDetails,
  fuPractice,
  hanDisplay,
  onOpenYakuList,
  onOpenScoreTable,
  notes,
}: ResultLayoutProps) {
  const t = useTranslations("agariScore");
  const tScoreTable = useTranslations("scoreTable");
  const { initialBreakdown } = view;

  const breakdownSections = useResultBreakdownSections({
    tabs: view.breakdownTabs,
    answer,
    hanDisplay,
    onOpenScoreTable: () => onOpenScoreTable(true),
    onOpenYakuList,
    fuDetails,
    fuPractice,
  });

  const breakdownPanel = useBreakdownPanelState();
  // 正解の値から開く入口。その内訳が無い（満貫以上の符など）ときは文字のまま
  const revealBreakdown = (kind: BreakdownKind) =>
    breakdownSections.some((section) => section.kind === kind)
      ? () =>
          breakdownPanel.reveal(
            kind,
            breakdownPanel.chosenKind ?? initialBreakdown,
          )
      : undefined;

  return (
    // 表の箱・見出し・列幅の約束は ResultTableFrame（役なしのマスの表と共有）
    <ResultTableFrame
      embedded={embedded}
      notes={notes}
      footer={
        breakdownSections.length > 0 ? (
          <BreakdownPanel
            title={t("result.details.toggle")}
            sections={breakdownSections}
            initialKind={initialBreakdown}
            surface="sunken"
            state={breakdownPanel}
            action={
              // 点数の行の「点数表を確認」と同じ導線。正解の位置へ着地
              // させたいときは内訳の答えの値（翻数・符）を押す
              <ReferenceLinkButton
                icon={<TableIcon className="size-3.5 shrink-0" />}
                label={tScoreTable("viewScoreTable")}
                hitArea="row"
                onClick={() => onOpenScoreTable(false)}
              />
            }
          />
        ) : undefined
      }
    >
      {requireYaku && (
        <YakuRow
          judged={view.judged}
          answeredYakuJudgements={view.answeredYakuJudgements}
          correctYakuJudgements={view.correctYakuJudgements}
          onOpenYakuList={onOpenYakuList}
        />
      )}
      <HanRow row={rows.han} onRevealBreakdown={revealBreakdown("han")} />
      {rows.fu !== undefined && (
        <FuRow row={rows.fu} onRevealBreakdown={revealBreakdown("fu")} />
      )}
      <ScoreRow row={rows.score} onOpenScoreTable={onOpenScoreTable} />
    </ResultTableFrame>
  );
}
