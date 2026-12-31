import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  tableFormatOf,
  type ScoreTableAnswer,
  type TableFormat,
} from "@mahjong-scoring/core";
import { formatScoreAnswer } from "@mahjong-scoring/features/results/format-score-answer";
import {
  restoreScoreQuestion,
  scoreResultSummary,
  type ScoreQuestionResult,
} from "@mahjong-scoring/features/results/score-question-result";
import {
  scoreTableFocusOfResult,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";
import { buildSanmaResultNotesOfResult } from "@mahjong-scoring/features/results/sanma-result-notes";
import { buildYakumanCapNote } from "@mahjong-scoring/features/results/yakuman-cap-note";

import { TehaiMentsuBreakdown } from "../../board/tehai-mentsu-breakdown";
import { ScoreResultTehaiPatternNotes } from "../../board/tehai-pattern-notes";
import { useFuHanOrder } from "../../hooks/use-display-settings-store";
import { ScoreTableExcerpt } from "../../score-table/score-table-excerpt";
import { ScoreTableModal } from "../endless/agari-score/score-table-modal";
import { AnswerComparison } from "./answer-comparison";
import { ProblemListAccordion } from "./problem-list-accordion";
import { QuestionDisplay } from "./question-display";
import { SanmaResultNotesPanel } from "./sanma-result-notes-panel";
import { ScoreBreakdownPanel } from "./score-breakdown-panel";

interface ScoreProblemListProps {
  readonly results: readonly ScoreQuestionResult[];
  /** i18n の翻訳ネームスペース（例: "scoreTableChallenge"） */
  readonly translationNamespace: string;
  /**
   * 正解を表示する際のレンダリング関数（省略時は回答と同じ書式で、正解の
   * 行を押すとその和了の点数早見表を開く）
   */
  readonly renderCorrectAnswer?: (
    answer: ScoreTableAnswer,
    result: ScoreQuestionResult,
  ) => ReactNode;
  /** ユーザー回答を表示する際のフォーマット関数（省略時は {@link formatScoreAnswer}） */
  readonly formatAnswer?: (
    answer: ScoreTableAnswer,
    t: (key: string) => string,
  ) => string;
}

/**
 * 点数系練習共通の問題別フィードバック一覧
 * 点数問題一覧
 *
 * web の `ScoreProblemList` の移植。各問を開閉カードで並べ、正誤と正解・
 * ユーザー回答の詳細を確認できる。出題スナップショットを持つ結果（点数表
 * 早引き以外）は、出題時と同じ手牌表示も再現する。
 *
 * 詳細は「手牌 → 面子分解 → 答え合わせ → 符・翻数の内訳」の順。内訳を答え
 * 合わせの後に置くのは、開いても正解と自分の回答が内訳の下へ押し出されない
 * ようにするため（web と同じ）。符の内訳は 4 翻以下の問題だけが持つ（符で満貫に
 * 届いた手も含む。5 翻以上は符が点数に効かない）。2 つは 1 つの入口から切り替え（{@link ScoreBreakdownPanel}）、
 * 既定で閉じる。
 *
 * 正解の行は押すと、行のすぐ下にこの和了の点数表の抜粋（正解の行と前後
 * 1 行。正解のセルをハイライト）を開閉する。和了形の点数計算の答え合わせの
 * 点数の行（`ResultDisplay`）と同じ約束で、切り替え付きの点数早見表の全体は
 * 抜粋の「点数表全体を見る」からシートで開く。
 */
export function ScoreProblemList({
  results,
  translationNamespace,
  renderCorrectAnswer,
  formatAnswer = formatScoreAnswer,
}: ScoreProblemListProps) {
  const t = useTranslations(translationNamespace);
  // 役満止まりの注記は内訳表（challenge.yakuBreakdown）と同じ語彙で組む
  const tBreakdown = useTranslations("challenge.yakuBreakdown");
  const fuHanOrder = useFuHanOrder();
  const translate = (key: string) => t(key);
  const tAgariScore = useTranslations("agariScore");
  // 点数表のシートで開く位置と対局の形式。閉じている間は undefined
  const [scoreTable, setScoreTable] = useState<
    | { readonly focus: ScoreTableFocus; readonly tableFormat: TableFormat }
    | undefined
  >(undefined);

  return (
    <>
      <ProblemListAccordion
        results={results}
        translationNamespace={translationNamespace}
        outcome={(r) => r.outcome}
        renderSummary={(result) => scoreResultSummary(result, t, fuHanOrder)}
        renderDetail={(result) => {
          const snapshot = result.question;
          const question =
            snapshot && restoreScoreQuestion(snapshot, result.isTsumo);
          // 点数表（抜粋とシート）は問題と同じ形式で開く
          const tableFormat = tableFormatOf(snapshot?.sanma?.rule);

          return (
            <View style={styles.detail}>
              {question && <QuestionDisplay question={question} />}
              {question && (
                <TehaiMentsuBreakdown
                  tehai={question.tehai}
                  context={question}
                />
              )}
              <ScoreAnswerComparison
                result={result}
                tableFormat={tableFormat}
                translationNamespace={translationNamespace}
                correct={
                  renderCorrectAnswer?.(result.correctAnswer, result) ??
                  formatAnswer(result.correctAnswer, translate)
                }
                user={
                  result.userAnswer === undefined
                    ? undefined
                    : formatAnswer(result.userAnswer, translate)
                }
                // 正解の値を差し替える練習は、抜粋を開く行にしない
                expandable={renderCorrectAnswer === undefined}
                onOpenFullScoreTable={() =>
                  setScoreTable({
                    focus: scoreTableFocusOfResult(result),
                    tableFormat,
                  })
                }
              />
              <SanmaResultNotesPanel
                notes={buildSanmaResultNotesOfResult(result, tAgariScore)}
              />
              {/* 符と翻数の内訳。符は 5 翻以上の問題に無く、出題を持たない
                  点数表早引きにはどちらも無い */}
              {snapshot !== undefined && (
                <ScoreBreakdownPanel
                  fu={
                    snapshot.fuDetails !== undefined && result.fu !== undefined
                      ? { details: snapshot.fuDetails, answer: result.fu }
                      : undefined
                  }
                  yakuDetails={snapshot.yakuDetails}
                  yakuNote={buildYakumanCapNote(
                    snapshot.yakuDetails,
                    result.yakumanMultiplier,
                    (key, values) => tBreakdown(key, values),
                  )}
                />
              )}
              {/* 間違えやすい形に当たる問題だけ、詳細の末尾に閉じた入口を添える */}
              <ScoreResultTehaiPatternNotes result={result} />
            </View>
          );
        }}
      />
      {scoreTable !== undefined && (
        <ScoreTableModal
          isOpen
          onClose={() => setScoreTable(undefined)}
          focus={scoreTable.focus}
          highlighted
          tableFormat={scoreTable.tableFormat}
        />
      )}
    </>
  );
}

/**
 * 1 問の答え合わせ（正解の行の下に点数表の抜粋を開閉する）
 *
 * 開閉の状態は問題ごとに持つ（既定で閉じる。不正解でも勝手に開かない）。
 */
function ScoreAnswerComparison({
  result,
  tableFormat,
  translationNamespace,
  correct,
  user,
  expandable,
  onOpenFullScoreTable,
}: {
  readonly result: ScoreQuestionResult;
  readonly tableFormat: TableFormat;
  readonly translationNamespace: string;
  readonly correct: ReactNode;
  readonly user: ReactNode;
  readonly expandable: boolean;
  readonly onOpenFullScoreTable: () => void;
}) {
  const tChallenge = useTranslations("challenge");
  const [isExcerptOpen, setIsExcerptOpen] = useState(false);
  return (
    <AnswerComparison
      translationNamespace={translationNamespace}
      outcome={result.outcome}
      correct={correct}
      correctExpansion={
        expandable
          ? {
              expanded: isExcerptOpen,
              onToggle: () => setIsExcerptOpen((open) => !open),
              accessibilityHint: tChallenge("openInScoreTable"),
              testID: "answer-comparison-correct",
              content: (
                <ScoreTableExcerpt
                  focus={scoreTableFocusOfResult(result)}
                  tableFormat={tableFormat}
                  onOpenFull={onOpenFullScoreTable}
                  linkInset={0}
                />
              ),
            }
          : undefined
      }
      user={user}
    />
  );
}

const styles = StyleSheet.create({
  detail: {
    gap: 12,
  },
});
