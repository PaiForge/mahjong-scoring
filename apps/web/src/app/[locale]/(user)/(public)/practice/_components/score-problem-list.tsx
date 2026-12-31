"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  tableFormatOf,
  type ScoreTableAnswer,
  type TableFormat,
} from "@mahjong-scoring/core";
import { useFuHanOrder } from "@/app/_hooks/use-display-settings-store";
import { QuestionDisplay } from "../agari-score/_components/question-display";
import type { ScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
import {
  restoreScoreQuestion,
  scoreResultSummary,
} from "@mahjong-scoring/features/results/score-question-result";
import { buildSanmaResultNotesOfResult } from "@mahjong-scoring/features/results/sanma-result-notes";
import { buildYakumanCapNote } from "@mahjong-scoring/features/results/yakuman-cap-note";
import {
  scoreTableFocusOfResult,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";
import { ScoreTableExcerpt } from "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-excerpt";
import { AnswerComparison } from "./answer-comparison";
import { ProblemListAccordion } from "./problem-list-accordion";
import { SanmaResultNotesPanel } from "./sanma-result-notes-panel";
import { TehaiMentsuBreakdown } from "./tehai-mentsu-breakdown";
import { ScoreResultTehaiPatternNotes } from "./tehai-pattern-notes";
import { ScoreBreakdownPanel } from "./score-breakdown-panel";

interface ScoreProblemListProps {
  readonly results: readonly ScoreQuestionResult[];
  /** i18n の翻訳ネームスペース（例: "scoreTableChallenge"） */
  readonly translationNamespace: string;
  /** 正解を表示する際のレンダリング関数。リンク付き表示などをカスタマイズできる */
  readonly renderCorrectAnswer: (
    answer: ScoreTableAnswer,
    result: ScoreQuestionResult,
  ) => ReactNode;
  /** ユーザー回答を表示する際のフォーマット関数 */
  readonly formatAnswer: (
    answer: ScoreTableAnswer,
    t: (key: string) => string,
  ) => string;
  /**
   * 渡すと正解の行を押せる行にし、押すと行のすぐ下に点数表の抜粋（正解の行と
   * 前後 1 行）を開閉する。抜粋の「点数表全体を見る」でこれを呼ぶ
   */
  readonly onOpenFullScoreTable?: (
    focus: ScoreTableFocus,
    tableFormat: TableFormat,
  ) => void;
}

/**
 * 点数系練習共通の問題別フィードバック一覧
 * 点数問題一覧
 *
 * 各問をアコーディオン形式で表示し、正誤と正解・ユーザー回答の詳細を確認できる。
 * 出題スナップショットを持つ結果（点数表早引き以外）は、出題時と同じ手牌
 * 表示も再現する。
 *
 * 詳細は「手牌 → 面子分解 → 答え合わせ → 符・翻数の内訳（符と翻の根拠）→
 * 当たる問題だけ手牌パターンの注意書き」の順に並べる。内訳を答え合わせの後に置くのは、トレーニングの答え合わせ
 * （`ResultDisplay`）と同じく、開いても正解と自分の回答が内訳の下へ
 * 押し出されないようにするため。要約行は「子・ロン・40符・2翻」としか言わないので、
 * 間違えた人が数え直すには符と翻それぞれの根拠が要る。面子分解は牌の分け方まで
 * しか見せず、副底・門前加符・ツモ符・待ち符と 10 符単位の切り上げは符の内訳
 * （合計符練習の結果ページと同じ表）が受け持つ。符の内訳は 4 翻以下の問題だけが
 * 持つ（3 翻 70 符のように符で満貫に届いた手も含む。5 翻以上は符が点数に効かない）。翻数の内訳は翻数即答
 * 練習の結果ページと同じ表を使う。2 つは 1 つの入口から切り替える
 * （{@link ScoreBreakdownPanel}）。
 *
 * 内訳は既定で閉じている。ここで問われているのは点数であって符や翻ではなく、
 * 開いたままだと行数だけ詳細が縦に伸びる。
 *
 * `onOpenFullScoreTable` を渡すと、答え合わせの正解の行は押すと行のすぐ下に
 * 点数表の抜粋を開閉する（和了形の点数計算のスマホ幅の答え合わせの点数の行と
 * 同じ約束）。
 */
export function ScoreProblemList({
  results,
  translationNamespace,
  renderCorrectAnswer,
  formatAnswer,
  onOpenFullScoreTable,
}: ScoreProblemListProps) {
  const t = useTranslations(translationNamespace);
  const tAgariScore = useTranslations("agariScore");
  // 役満止まりの注記は内訳表（challenge.yakuBreakdown）と同じ語彙で組む
  const tBreakdown = useTranslations("challenge.yakuBreakdown");
  const fuHanOrder = useFuHanOrder();

  return (
    <ProblemListAccordion
      results={results}
      translationNamespace={translationNamespace}
      outcome={(r) => r.outcome}
      renderSummary={(result) => scoreResultSummary(result, t, fuHanOrder)}
      renderDetail={(result) => {
        const snapshot = result.question;
        const question =
          snapshot && restoreScoreQuestion(snapshot, result.isTsumo);

        return (
          <div className="space-y-3">
            {question && <QuestionDisplay question={question} />}
            {question && (
              <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
            )}
            <ScoreAnswerComparison
              result={result}
              translationNamespace={translationNamespace}
              correct={renderCorrectAnswer(result.correctAnswer, result)}
              user={
                result.userAnswer === undefined
                  ? undefined
                  : formatAnswer(result.userAnswer, t)
              }
              onOpenFullScoreTable={onOpenFullScoreTable}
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
                  tBreakdown,
                )}
              />
            )}
            {/* 間違えやすい形に当たる問題だけ、詳細の末尾に閉じた入口を添える */}
            <ScoreResultTehaiPatternNotes result={result} />
          </div>
        );
      }}
    />
  );
}

/**
 * 1 問の答え合わせ（`onOpenFullScoreTable` があれば正解の行の下に点数表の抜粋を開閉する）
 *
 * 開閉の状態は問題ごとに持つ（既定で閉じる。不正解でも勝手に開かない）。
 */
function ScoreAnswerComparison({
  result,
  translationNamespace,
  correct,
  user,
  onOpenFullScoreTable,
}: {
  readonly result: ScoreQuestionResult;
  readonly translationNamespace: string;
  readonly correct: ReactNode;
  readonly user: ReactNode;
  readonly onOpenFullScoreTable?: ScoreProblemListProps["onOpenFullScoreTable"];
}) {
  const tChallenge = useTranslations("challenge");
  const [isExcerptOpen, setIsExcerptOpen] = useState(false);
  const focus = scoreTableFocusOfResult(result);
  // 点数表（抜粋とモーダル）は問題と同じ形式で開く
  const tableFormat = tableFormatOf(result.question?.sanma?.rule);
  return (
    <AnswerComparison
      translationNamespace={translationNamespace}
      outcome={result.outcome}
      correct={correct}
      user={user}
      correctExpansion={
        onOpenFullScoreTable === undefined
          ? undefined
          : {
              expanded: isExcerptOpen,
              onToggle: () => setIsExcerptOpen((open) => !open),
              hint: tChallenge("openInScoreTable"),
              content: (
                <ScoreTableExcerpt
                  focus={focus}
                  tableFormat={tableFormat}
                  onOpenFull={() => onOpenFullScoreTable(focus, tableFormat)}
                  insetLink={false}
                />
              ),
            }
      }
    />
  );
}
