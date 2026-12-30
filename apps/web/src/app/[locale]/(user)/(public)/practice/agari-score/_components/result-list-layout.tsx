"use client";

import { useTranslations } from "next-intl";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import { useResultRowExpansion } from "@mahjong-scoring/features/results/use-result-row-expansion";
import { ScoreTableExcerpt } from "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-excerpt";
import { AGARI_SCORE_RESULT_TOUR_ID } from "../_lib/tour-ids";
import type { ResultLayoutProps } from "./result-layout-props";
import {
  ResultList,
  ResultListAnswerValue,
  ResultListCorrectValue,
  ResultListRow,
} from "./result-list";
import { useResultBreakdownSections } from "./use-result-breakdown-sections";
import { YakuJudgementChips } from "./yaku-judgement-chips";

/**
 * スマホ幅の答え合わせ（項目ごとに 1 行の一覧。アプリの `ResultDisplay` と同じ形）
 * 結果表示の一覧の形
 *
 * 行を押すと、翻数・符の行はその行のすぐ下にその内訳だけを、点数の行は点数表の
 * 抜粋（この和了の表の正解の行と前後 1 行）を開く（もう一度押すと畳む）。役の
 * 行は役一覧を開く（役のチップを押すとその役で開く）。
 *
 * デスクトップ幅の形（`ResultTableLayout`）は内訳を表の下の 1 つの展開エリアに
 * まとめて切り替えで選ばせ、点数表はモーダルで開くが、スマホでは押した行と
 * 開いた中身が離れ、選び直しの手間も増えるので、行ごとに開閉する。切り替え
 * 付きの点数表の全体は行の下に置くには大きいので抜粋に留め、全体は抜粋の
 * 末尾の「点数表全体を見る」からモーダルで開く。役一覧は全役の長い一覧なので
 * モーダルに残す。行が押せることは右端の矢印で示すので、表の形にある点数表・
 * 役一覧への補助リンクは置かない。
 *
 * 行の開閉の約束（別々に開閉・既定で閉じる）はアプリと共有の
 * {@link useResultRowExpansion} にある。
 */
export function ResultListLayout({
  embedded,
  requireYaku,
  view,
  rows,
  answer,
  fuDetails,
  fuPractice,
  hanDisplay,
  scoreTableFocus,
  tableFormat,
  onOpenYakuList,
  onOpenScoreTable,
  notes,
}: ResultLayoutProps) {
  const t = useTranslations("agariScore");

  const breakdownSections = useResultBreakdownSections({
    tabs: view.breakdownTabs,
    answer,
    hanDisplay,
    onOpenYakuList,
    fuDetails,
    fuPractice,
    placement: "row",
  });

  const expansion = useResultRowExpansion();
  // 翻数・符の行の開閉。その内訳が無い（満貫以上の符など）ときは押せない行
  const breakdownOf = (kind: BreakdownKind) => {
    const section = breakdownSections.find((entry) => entry.kind === kind);
    if (section === undefined) return {};
    return {
      action: {
        kind: "expand" as const,
        onPress: () => expansion.toggle(kind),
        expanded: expansion.isExpanded(kind),
        hint: t("result.openBreakdown"),
      },
      expandedContent: section.content,
    };
  };

  return (
    <ResultList embedded={embedded}>
      {requireYaku && (
        <ResultListRow
          label={t("form.labels.yaku")}
          tourId={AGARI_SCORE_RESULT_TOUR_ID.yaku}
          action={{
            kind: "open",
            onPress: () => onOpenYakuList(),
            hint: t("result.viewYakuList"),
          }}
          answer={
            view.judged ? (
              <YakuJudgementChips
                judgements={view.answeredYakuJudgements}
                align="end"
                emptyLabel={t("result.details.none")}
                onSelect={onOpenYakuList}
              />
            ) : (
              <ResultListAnswerValue cell={{ kind: "unanswered" }} />
            )
          }
          correct={
            <YakuJudgementChips
              judgements={view.correctYakuJudgements}
              align="end"
              emptyLabel={t("result.details.none")}
              onSelect={onOpenYakuList}
            />
          }
        />
      )}
      <ResultListRow
        label={t("form.labels.han")}
        {...breakdownOf("han")}
        answer={<ResultListAnswerValue cell={rows.han.answer} />}
        correct={
          <ResultListCorrectValue
            value={
              rows.han.correctNote === undefined
                ? rows.han.correct
                : `${rows.han.correct} (${rows.han.correctNote})`
            }
          />
        }
      />
      {rows.fu !== undefined && (
        <ResultListRow
          label={t("form.labels.fu")}
          {...breakdownOf("fu")}
          answer={<ResultListAnswerValue cell={rows.fu.answer} />}
          correct={<ResultListCorrectValue value={rows.fu.correct} />}
        />
      )}
      {/* 点数は最終的な答えなので、正解の値の中でここだけ一段大きくする。
          行を押すと点数表の抜粋を行の下に開く */}
      <ResultListRow
        final
        label={t("form.labels.score")}
        tourId={AGARI_SCORE_RESULT_TOUR_ID.score}
        action={{
          kind: "expand",
          onPress: () => expansion.toggle("score"),
          expanded: expansion.isExpanded("score"),
          hint: t("result.openInScoreTable"),
        }}
        expandedLayout="flush"
        expandedContent={
          <ScoreTableExcerpt
            focus={scoreTableFocus}
            tableFormat={tableFormat}
            onOpenFull={() => onOpenScoreTable(true)}
          />
        }
        answer={<ResultListAnswerValue cell={rows.score.answer} />}
        correct={<ResultListCorrectValue value={rows.score.correct} emphasis />}
      />
      {/* 手牌パターンの注意書き。行と同じ左右の余白で、行の間の線の下に置く。
          何も描かない問題では線ごと消える */}
      {notes !== undefined && (
        <div className="px-4 empty:hidden has-[[aria-expanded=true]]:pb-4">
          {notes}
        </div>
      )}
    </ResultList>
  );
}
