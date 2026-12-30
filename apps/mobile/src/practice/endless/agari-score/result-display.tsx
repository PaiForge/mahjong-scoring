import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { formatHan } from "@mahjong-scoring/features/practice/score/format-answer";
import { buildScoreResultValueRows } from "@mahjong-scoring/features/results/score-result-rows";
import { resolveScoreResultView } from "@mahjong-scoring/features/results/score-result-view";
import { questionAllowsDoubleYakuman } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { buildSanmaResultNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import { radius } from "../../../lib/theme";
import { themed } from "../../../lib/use-theme";

import { useAllowDoubleYakuman } from "../../../hooks/use-rule-settings-store";
import { useYakuOrder } from "../../../hooks/use-yaku-order-store";
import { useYakuCheatsheetModal } from "../../use-yaku-cheatsheet-modal";
import { useFuHanOrder } from "../../../hooks/use-display-settings-store";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import { useResultRowExpansion } from "@mahjong-scoring/features/results/use-result-row-expansion";
import { FuPracticeEntries } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { useResultBreakdownSections } from "./use-result-breakdown-sections";
import {
  CorrectValue,
  ResultAnswerValue,
  ResultRow,
  ResultSection,
  ResultTableFrame,
  ResultUnansweredValue,
} from "./result-table-frame";
import { ScoreTableExcerpt } from "../../../score-table/score-table-excerpt";
import { PracticeEntryRows } from "./practice-entry-rows";
import { ScoreTableModal } from "./score-table-modal";
import { scoreTableFocusOfQuestion } from "@mahjong-scoring/features/score-table/focus";
import { useScoreTableModal } from "@mahjong-scoring/features/score-table/use-score-table-modal";
import { YakuJudgementChips } from "./yaku-judgement-chips";
import type { ResultDisplayProps } from "@mahjong-scoring/features/results/result-display-props";

/**
 * 回答結果表示（web の `ResultDisplay`）
 * 結果表示
 *
 * 「正解」と「あなたの回答」を項目（役・翻数・符・点数）ごとに 1 行ずつ並べる
 * （{@link ResultTableFrame}。web の 3 列の表ではなく iOS の一覧の形）。
 * `userAnswer` / `result` が無い場合は無回答の正解開示として描き、「あなたの
 * 回答」は落とさず各行に未回答の印を出す（行の形を問題ごとに変えないため）。
 *
 * 行を押すと、翻数・符の行はその行のすぐ下にその内訳だけを、点数の行は
 * 点数表の抜粋（この和了の表の正解の行と前後 1 行。正解のセルをハイライト）を
 * 開く（もう一度押すと畳む）。役の行は役一覧のシートを開く（役のチップを
 * 押すとその役で開く）。web は翻数・符の内訳を表の下の 1 つの展開エリアに
 * まとめて切り替えで選ばせ、点数表はモーダルで開くが、スマホでは押した行と
 * 開いた中身が離れ、選び直しの手間も増えるので、行ごとに開閉する。点数表だけを
 * シートにすると、翻数・符・点数と並ぶ行のうち 1 つだけ開き方が違って見える
 * ため、点数の行も行の下に開く。ただし切り替え付きの表の全体は行の下に置くには
 * 大きいので抜粋に留め、全体は抜粋の末尾の「点数表全体を見る」からシートで開く
 * （{@link ScoreTableExcerpt}）。役一覧は全役の長い一覧なのでシートに残す。
 * 行が押せることは右端の矢印で示すので、web にある点数表・役一覧への補助
 * リンクは置かない。
 */
export function ResultDisplay({
  question,
  userAnswer,
  result,
  answerSummary,
  requireYaku = false,
  requireHanFu = true,
  exactHan = false,
  requireFuForMangan = false,
  embedded = false,
  notes,
}: ResultDisplayProps & {
  /**
   * 一覧の枠の中、最後の行（点数）の下に置くもの。手牌パターンの注意書き
   * （`AgariTehaiPatternNotes` を `placement="divided"` で）を渡す（web と同じ）
   */
  readonly notes?: ReactNode;
}) {
  const t = useTranslations("agariScore");
  const tScoreTable = useTranslations("scoreTable");
  const { answer } = question;
  // ダブル役満採用時は 26 翻を役満へ丸めず「ダブル役満」と表示する
  // 三麻の問題は端末の設定ではなく、問題が持つ三麻のルールで決まる
  const allowDoubleYakuman = questionAllowsDoubleYakuman(
    question,
    useAllowDoubleYakuman(),
  );
  const styles = useStyles();
  // 三麻の補足（ツモの合計と四麻との差・抜いた北がドラになること）を一覧の下に添える
  const sanmaNotes = buildSanmaResultNotes(question, t);
  // 点数表（抜粋とシート）は問題と同じ形式で開く
  const tableFormat = question.sanma === undefined ? "yonma" : "sanma";
  // 点数表の全体（切り替え付き）。点数の行の抜粋から正解のセルで開く
  const scoreTable = useScoreTableModal();

  // 役の振り分け・内訳の並び・符の行の有無・判定の見せ方は web と共有する
  const view = resolveScoreResultView({
    question,
    userAnswer,
    result,
    requireHanFu,
    requireFuForMangan,
    yakuOrder: useYakuOrder(),
    fuHanOrder: useFuHanOrder(),
  });
  const {
    judged,
    answeredYakuJudgements,
    correctYakuJudgements,
    correctYakuNames,
    breakdownTabs,
  } = view;
  // 役一覧は成立していた役に印を付け、押した役まで送って開く
  const { openYakuCheatsheet, yakuCheatsheetModal } =
    useYakuCheatsheetModal(correctYakuNames);

  // 翻数・符・点数の行の値（回答・正解・区分名）は web と共有する
  const rows = buildScoreResultValueRows(view, answer, {
    t,
    tScoreTable,
    exactHan,
    allowDoubleYakuman,
    answerSummary,
  });

  const scoreTableFocus = scoreTableFocusOfQuestion(question);

  const hanDisplay = (hanValue: number) =>
    formatHan(hanValue, { t, exactHan, allowDoubleYakuman });

  const breakdownSections = useResultBreakdownSections({
    tabs: breakdownTabs,
    answer,
    hanDisplay,
    onOpenYakuList: openYakuCheatsheet,
    fuDetails: question.fuDetails,
    fuPractice: (
      <FuPracticeEntries question={question} Rows={PracticeEntryRows} />
    ),
  });

  // 開いている行の中身（翻数・符の内訳と点数表）。行ごとに別々に開閉する
  // （スマホ幅の web と共有。約束は `useResultRowExpansion`）
  const expansion = useResultRowExpansion();
  // 翻数・符の行の開閉。その内訳が無い（満貫以上の符など）ときは押せない行
  const breakdownOf = (kind: BreakdownKind, testID: string) => {
    const section = breakdownSections.find((entry) => entry.kind === kind);
    if (section === undefined) return {};
    return {
      action: {
        kind: "expand" as const,
        onPress: () => expansion.toggle(kind),
        expanded: expansion.isExpanded(kind),
        accessibilityHint: t("result.openBreakdown"),
        testID,
      },
      expandedContent: section.content,
    };
  };

  return (
    <View>
      <ResultTableFrame embedded={embedded}>
        {requireYaku && (
          <ResultSection first>
            <ResultRow
              label={t("form.labels.yaku")}
              action={{
                kind: "open",
                onPress: () => openYakuCheatsheet(),
                accessibilityHint: t("result.viewYakuList"),
                testID: "result-correct-yaku",
              }}
              answer={
                judged ? (
                  <YakuJudgementChips
                    judgements={answeredYakuJudgements}
                    emptyLabel={t("result.details.none")}
                    onSelect={openYakuCheatsheet}
                  />
                ) : (
                  <ResultUnansweredValue />
                )
              }
              correct={
                <YakuJudgementChips
                  judgements={correctYakuJudgements}
                  emptyLabel={t("result.details.none")}
                  onSelect={openYakuCheatsheet}
                />
              }
            />
          </ResultSection>
        )}

        <ResultSection first={!requireYaku}>
          <ResultRow
            label={t("form.labels.han")}
            {...breakdownOf("han", "result-correct-han")}
            answer={<ResultAnswerValue cell={rows.han.answer} />}
            correct={
              <CorrectValue
                value={
                  rows.han.correctNote === undefined
                    ? rows.han.correct
                    : `${rows.han.correct} (${rows.han.correctNote})`
                }
              />
            }
          />
        </ResultSection>

        {rows.fu !== undefined && (
          <ResultSection>
            <ResultRow
              label={t("form.labels.fu")}
              {...breakdownOf("fu", "result-correct-fu")}
              answer={<ResultAnswerValue cell={rows.fu.answer} />}
              correct={<CorrectValue value={rows.fu.correct} />}
            />
          </ResultSection>
        )}

        <ResultSection>
          {/* 点数は最終的な答えなので、正解の値の中でここだけ一段大きくする。
              行を押すと点数表の抜粋を行の下に開く */}
          <ResultRow
            final
            label={t("form.labels.score")}
            action={{
              kind: "expand",
              onPress: () => expansion.toggle("score"),
              expanded: expansion.isExpanded("score"),
              accessibilityHint: t("result.openInScoreTable"),
              testID: "result-correct-score",
            }}
            expandedLayout="flush"
            expandedContent={
              <ScoreTableExcerpt
                focus={scoreTableFocus}
                tableFormat={tableFormat}
                onOpenFull={() => scoreTable.open(true)}
              />
            }
            answer={<ResultAnswerValue cell={rows.score.answer} />}
            correct={<CorrectValue value={rows.score.correct} emphasis />}
          />
        </ResultSection>
        {notes}
      </ResultTableFrame>

      {/* 三麻の補足。回答欄は四麻と同じ「子から / 親から」のままなので、受け取る
          合計が四麻より少ないことはここで必ず見せる（補助の面。正誤の色は使わない） */}
      {sanmaNotes !== undefined && (
        <View style={styles.sanmaNotes} testID="result-sanma-notes">
          {sanmaNotes.tsumoTotal !== undefined && (
            <Text style={styles.sanmaTotal}>{sanmaNotes.tsumoTotal}</Text>
          )}
          {sanmaNotes.tsumoLoss !== undefined && (
            <Text style={styles.sanmaNote}>{sanmaNotes.tsumoLoss}</Text>
          )}
          {sanmaNotes.nukiPeiIsDora !== undefined && (
            <Text style={styles.sanmaNote}>{sanmaNotes.nukiPeiIsDora}</Text>
          )}
        </View>
      )}

      <ScoreTableModal
        isOpen={scoreTable.isOpen}
        onClose={scoreTable.close}
        focus={scoreTableFocus}
        highlighted={scoreTable.highlighted}
        tableFormat={tableFormat}
      />
      {yakuCheatsheetModal}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    sanmaNotes: {
      marginTop: 16,
      gap: 4,
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.brandSubtle,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    sanmaTotal: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.foreground,
    },
    sanmaNote: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.surface700,
    },
  }),
);
