import { View } from "react-native";
import { useTranslations } from "use-intl";
import { getScoreLevelName } from "@mahjong-scoring/core";
import {
  formatHan,
  formatPayment,
} from "@mahjong-scoring/features/practice/score/format-answer";
import { formatScoreAnswer } from "@mahjong-scoring/features/results/format-score-answer";
import { paymentToScoreTableAnswer } from "@mahjong-scoring/features/results/payment-adapter";
import { resolveScoreResultView } from "@mahjong-scoring/features/results/score-result-view";

import { TableIcon } from "../../../components/icons/icons";
import { useAllowDoubleYakuman } from "../../../hooks/use-rule-settings-store";
import { useYakuOrder } from "../../../hooks/use-yaku-order-store";
import { colors } from "../../../lib/theme";
import { ReferenceLinkButton } from "../../components/reference-link-button";
import { useYakuCheatsheetModal } from "../../use-yaku-cheatsheet-modal";
import { useFuHanOrder } from "../../../hooks/use-display-settings-store";
import { BreakdownPanel } from "../../components/breakdown-panel";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import { useBreakdownPanelState } from "@mahjong-scoring/features/results/use-breakdown-panel-state";
import { useResultBreakdownSections } from "./use-result-breakdown-sections";
import {
  CorrectValue,
  JudgedValue,
  ResultRow,
  ResultSection,
  ResultTableFrame,
  ResultUnansweredValue,
} from "./result-table-frame";
import { ScoreTableModal } from "./score-table-modal";
import { scoreTableFocusOfQuestion } from "@mahjong-scoring/features/score-table/focus";
import { useScoreTableModal } from "@mahjong-scoring/features/score-table/use-score-table-modal";
import { YakuJudgementChips } from "./yaku-judgement-chips";
import type { ResultDisplayProps } from "@mahjong-scoring/features/results/result-display-props";

/**
 * 回答結果表示（web の `ResultDisplay`）
 * 結果表示
 *
 * 「正解」と「あなたの回答」を項目（役・翻数・符・点数）ごとに 1 行ずつ並べ
 * （{@link ResultTableFrame}。web の 3 列の表ではなく iOS の一覧の形）、翻数と
 * 符の内訳は一覧の最後の 1 つの展開エリア（{@link BreakdownPanel}）にまとめる。
 * 開いたときは間違えたほうの内訳を選ぶ。`userAnswer` / `result` が無い場合は無回答の
 * 正解開示として描き、「あなたの回答」は落とさず各行に未回答の印を出す
 * （行の形を問題ごとに変えないため）。
 *
 * 行を押すと、点数の行は点数早見表をその和了のセルで、役の行は役一覧を開き
 * （役のチップを押すとその役で開く）、翻数・符の行は内訳をその内訳で開く
 * （もう一度押すと畳む。web では正解の値そのものを押す）。そのため内訳の
 * 開閉の状態はこの部品が持ち、パネルへ渡す。行が押せることは右端の矢印で
 * 示すので、web にある点数表・役一覧への補助リンクは行には置かず、点数表の
 * 補助リンクだけを内訳の下に添える。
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
}: ResultDisplayProps) {
  const t = useTranslations("agariScore");
  const tScoreTable = useTranslations("scoreTable");
  const { answer } = question;
  // ダブル役満採用時は 26 翻を役満へ丸めず「ダブル役満」と表示する
  const allowDoubleYakuman = useAllowDoubleYakuman();
  const scoreLevelName = getScoreLevelName(answer.scoreLevel);
  // 点数表。値（点数・内訳の翻数と符）を押したときだけ正解のセルを
  // ハイライトする（表への補助リンクからは素の表を開く。web と同じ）
  const scoreTable = useScoreTableModal();

  // 役の振り分け・内訳の並び・符の行の有無・判定の見せ方は web と共有する
  const {
    judged,
    judgedHanFu,
    answeredYakuJudgements,
    correctYakuJudgements,
    correctYakuNames,
    showsFu,
    breakdownTabs,
    initialBreakdown,
  } = resolveScoreResultView({
    question,
    userAnswer,
    result,
    requireHanFu,
    requireFuForMangan,
    yakuOrder: useYakuOrder(),
    fuHanOrder: useFuHanOrder(),
  });
  // 役一覧は成立していた役に印を付け、押した役まで送って開く
  const { openYakuCheatsheet, yakuCheatsheetModal } =
    useYakuCheatsheetModal(correctYakuNames);

  const paymentDescription = formatScoreAnswer(
    paymentToScoreTableAnswer(answer.payment),
    (key) => t(`form.options.${key}`),
    { ronSuffix: t("result.pointSuffix") },
  );

  const hanDisplay = (hanValue: number) =>
    formatHan(hanValue, { t, exactHan, allowDoubleYakuman });

  const hanAnswer = judgedHanFu ? (
    <JudgedValue
      value={
        judgedHanFu.answer.han === undefined
          ? "-"
          : hanDisplay(judgedHanFu.answer.han)
      }
      isCorrect={judgedHanFu.result.isHanCorrect}
    />
  ) : answerSummary !== undefined ? (
    <JudgedValue value={answerSummary} isCorrect={false} />
  ) : (
    <ResultUnansweredValue />
  );

  const breakdownSections = useResultBreakdownSections({
    tabs: breakdownTabs,
    answer,
    hanDisplay,
    onOpenScoreTable: () => scoreTable.open(true),
    onOpenYakuList: openYakuCheatsheet,
    fuDetails: question.fuDetails,
  });

  const breakdownPanel = useBreakdownPanelState();
  // 翻数・符の行から開く入口。その内訳が無い（満貫以上の符など）ときは押せない行
  const shownKind = breakdownPanel.chosenKind ?? initialBreakdown;
  const breakdownAction = (kind: BreakdownKind, testID: string) =>
    breakdownSections.some((section) => section.kind === kind)
      ? {
          kind: "expand" as const,
          onPress: () => breakdownPanel.reveal(kind, shownKind),
          expanded: breakdownPanel.isOpen && shownKind === kind,
          accessibilityHint: t("result.openBreakdown"),
          testID,
        }
      : undefined;

  return (
    <View>
      <ResultTableFrame
        embedded={embedded}
        footer={
          breakdownSections.length > 0 ? (
            <BreakdownPanel
              title={t("result.details.toggle")}
              sections={breakdownSections}
              initialKind={initialBreakdown}
              surface="sunken"
              testID="result-breakdown"
              state={breakdownPanel}
              action={
                // 点数の行と同じ導線。正解の位置へ着地させたいときは内訳の
                // 答えの値（翻数・符）を押す
                <ReferenceLinkButton
                  icon={<TableIcon size={14} color={colors.mutedForeground} />}
                  label={tScoreTable("viewScoreTable")}
                  onPress={() => scoreTable.open(false)}
                />
              }
            />
          ) : undefined
        }
      >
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
            action={breakdownAction("han", "result-correct-han")}
            answer={hanAnswer}
            correct={
              <CorrectValue
                value={`${hanDisplay(answer.han)}${
                  exactHan && scoreLevelName ? ` (${scoreLevelName})` : ""
                }`}
              />
            }
          />
        </ResultSection>

        {showsFu && (
          <ResultSection>
            <ResultRow
              label={t("form.labels.fu")}
              action={breakdownAction("fu", "result-correct-fu")}
              answer={
                judgedHanFu ? (
                  <JudgedValue
                    value={`${judgedHanFu.answer.fu ?? "-"}${t("form.options.fuSuffix")}`}
                    isCorrect={judgedHanFu.result.isFuCorrect}
                  />
                ) : (
                  <ResultUnansweredValue />
                )
              }
              correct={
                <CorrectValue
                  value={`${answer.fu ?? "-"}${t("form.options.fuSuffix")}`}
                />
              }
            />
          </ResultSection>
        )}

        <ResultSection>
          {/* 点数は最終的な答えなので、正解の値の中でここだけ一段大きくする。
              行を押すと点数表を正解のセルで開く */}
          <ResultRow
            final
            label={t("form.labels.score")}
            action={{
              kind: "open",
              onPress: () => scoreTable.open(true),
              accessibilityHint: t("result.openInScoreTable"),
              testID: "result-correct-score",
            }}
            answer={
              judged ? (
                <JudgedValue
                  value={formatPayment(judged.answer, false, { t })}
                  isCorrect={judged.result.isScoreCorrect}
                />
              ) : (
                <ResultUnansweredValue />
              )
            }
            correct={<CorrectValue value={paymentDescription} emphasis />}
          />
        </ResultSection>
      </ResultTableFrame>

      <ScoreTableModal
        isOpen={scoreTable.isOpen}
        onClose={scoreTable.close}
        focus={scoreTableFocusOfQuestion(question)}
        highlighted={scoreTable.highlighted}
      />
      {yakuCheatsheetModal}
    </View>
  );
}

