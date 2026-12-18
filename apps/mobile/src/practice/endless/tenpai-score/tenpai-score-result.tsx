import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { HaiKindId } from "@mahjong-scoring/core";
import { sortHaiCodes } from "@mahjong-scoring/core";
import { cellQuestionOf } from "@mahjong-scoring/features/practice/tenpai-score/cell-ref";
import { useTenpaiScoreResultFocus } from "@mahjong-scoring/features/practice/tenpai-score/use-tenpai-score-result-focus";
import { correctCellAnswerOf } from "@mahjong-scoring/features/practice/tenpai-score/format-cell-answer";
import {
  machiTileMark,
  type MachiTileMark,
} from "@mahjong-scoring/features/practice/tenpai-score/machi-tile-mark";

import { TehaiMentsuBreakdown } from "../../../board/tehai-mentsu-breakdown";
import { radius } from "../../../lib/theme";
import { themed } from "../../../lib/use-theme";
import { JudgementMark } from "../../components/judgement-mark";
import { ResultDisplay } from "../agari-score/result-display";
import { machiTileMarkStyles } from "./machi-tile-mark-styles";
import { NoYakuResultDisplay } from "./no-yaku-result-display";
import { PANEL_BORDER, WaitCellTabs } from "./wait-cell-tabs";
import type { TenpaiScoreResultProps } from "@mahjong-scoring/features/practice/tenpai-score/result-props";
import { LocaleHai } from "../../../components/locale-hai";
import { TenpaiTehaiPatternNotes } from "../../../board/tehai-pattern-notes";

/**
 * 判定の印を付けた牌 1 枚
 * 印付きの牌
 *
 * 枠は印が無くても同じ太さで描く（色だけ透明にする）。印の有無で牌の
 * 大きさが変わると、2 列で同じ牌が縦にずれて比べにくい。
 */
function MarkedHai({
  hai,
  mark,
}: {
  readonly hai: HaiKindId;
  /** 判定の印。無いときは枠を透明にして場所だけ取る */
  readonly mark?: MachiTileMark;
}) {
  const styles = useStyles();
  const markStyles = useMarkStyles();
  return (
    <View style={[styles.markedHai, mark ? markStyles[mark] : styles.unmarked]}>
      <LocaleHai hai={hai} size="xs" />
    </View>
  );
}

/**
 * 聴牌形の点数計算の答え合わせ（web の `TenpaiScoreResult`）
 * 聴牌形結果表示
 *
 * 上に待ち牌（あなたの回答と正解）、下に待ちごとの点数計算（マスを選ぶ
 * タブと、選んだマスの内訳）を出す。どちらも「あなたの回答」と「正解」を
 * 並べた同じ形にする。面子分解はパネルの末尾、結果表の下に置く。
 *
 * 「次の問題へ」はここに持たず、盤面が画面の下端の帯（`Screen` の `footer`）に
 * 置く（web は結果の末尾。型は web と共有するので `onNext` だけ外して受ける）。
 */
export function TenpaiScoreResult({
  question,
  selectedMachi,
  machiJudgement,
  cellAnswers,
  cellResults,
  formatAnswerLines,
  requireYaku,
  requireHanFu,
  exactHan,
  requireFuForMangan,
}: Omit<TenpaiScoreResultProps, "onNext">) {
  const styles = useStyles();
  const t = useTranslations("tenpaiScore.result");
  const tCells = useTranslations("tenpaiScore.cells");
  const tScore = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const {
    cells,
    focused,
    setFocused,
    focusedKey,
    focusedQuestion,
    focusedAnswer,
    focusedResult,
  } = useTenpaiScoreResultFocus(question, cellAnswers, cellResults);
  // 選んだ順ではなく牌の順に並べ、正解の列と横に見比べられるようにする
  const answeredMachi = sortHaiCodes([...selectedMachi]);

  return (
    <View style={styles.root}>
      {/* 待ち牌の答え合わせ（「あなたの回答」と「正解」を並べる） */}
      <View style={styles.section}>
        <Text style={styles.heading}>{t("machiTitle")}</Text>
        <View style={styles.machiTable}>
          <View style={styles.machiHeader}>
            <Text style={styles.machiHeaderText}>
              {tScore("result.headers.answer")}
            </Text>
            <Text style={styles.machiHeaderText}>
              {tScore("result.headers.correct")}
            </Text>
          </View>
          <View style={styles.machiRow}>
            <View style={styles.machiCell}>
              {machiJudgement ? (
                <>
                  {answeredMachi.map((hai) => (
                    <MarkedHai
                      key={hai}
                      hai={hai}
                      mark={machiTileMark(hai, true, machiJudgement)}
                    />
                  ))}
                  <JudgementMark
                    verdict={machiJudgement.isCorrect ? "correct" : "incorrect"}
                    variant="compactBadge"
                    size={16}
                    accessibilityLabel={tCommon(
                      machiJudgement.isCorrect ? "correct" : "incorrect",
                    )}
                  />
                </>
              ) : (
                <Text style={styles.unanswered}>
                  {tScore("result.unanswered")}
                </Text>
              )}
            </View>
            <View style={styles.machiCell}>
              {question.waits.map((wait) => (
                // 選び落とした牌だけ印を残す（選んだ牌の正誤は回答の側が言う）
                <MarkedHai
                  key={wait.agariHai}
                  hai={wait.agariHai}
                  mark={machiTileMark(wait.agariHai, false, machiJudgement)}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* 待ちごとの点数計算の答え合わせ。タブで 1 マスずつ切り替える */}
      <View style={styles.section}>
        <Text style={styles.heading}>{t("summaryTitle")}</Text>
        <View>
          <WaitCellTabs
            cells={cells}
            cellResults={cellResults}
            focused={focused}
            onFocusCell={setFocused}
            correctAnswerLinesOf={(cell) =>
              formatAnswerLines(
                correctCellAnswerOf(cellQuestionOf(question, cell)),
                cell.isTsumo,
              )
            }
          />
          <View style={styles.panel}>
            {focusedQuestion ? (
              <View style={styles.panelBody}>
                <ResultDisplay
                  key={focusedKey}
                  question={focusedQuestion}
                  userAnswer={
                    focusedAnswer?.kind === "score"
                      ? focusedAnswer.answer
                      : undefined
                  }
                  result={
                    focusedAnswer?.kind === "score" ? focusedResult : undefined
                  }
                  // 「役なし」と答えたマスは翻・符・点数を持たないので、一言で列に出す
                  answerSummary={
                    focusedAnswer?.kind === "noYaku"
                      ? tCells("noYakuShort")
                      : undefined
                  }
                  requireYaku={requireYaku}
                  requireHanFu={requireHanFu}
                  exactHan={exactHan}
                  requireFuForMangan={requireFuForMangan}
                  embedded
                />
                <TehaiMentsuBreakdown
                  tehai={focusedQuestion.tehai}
                  context={focusedQuestion}
                />
              </View>
            ) : (
              <NoYakuResultDisplay
                userAnswer={focusedAnswer}
                result={focusedResult}
                requireYaku={requireYaku}
                requireHanFu={requireHanFu}
                exactHan={exactHan}
              />
            )}
          </View>
        </View>
      </View>

      {/* 待ちの間で役の有無・ロンの可否が割れる形だけ、末尾に閉じた入口を添える（web と同じ）。
          手全体の注意書きなので待ちごとの一覧には入れず、同じ枠を自分で持つ */}
      <TenpaiTehaiPatternNotes question={question} placement="framed" />
    </View>
  );
}

const useMarkStyles = themed(machiTileMarkStyles);

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      gap: 24,
    },
    section: {
      gap: 8,
    },
    heading: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface900,
    },
    machiTable: {
      borderRadius: radius.lg,
      backgroundColor: colors.surface50,
      padding: 16,
    },
    machiHeader: {
      flexDirection: "row",
      gap: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.surface300,
      paddingTop: 8,
      paddingBottom: 12,
    },
    machiHeaderText: {
      flex: 1,
      textAlign: "right",
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface600,
    },
    machiRow: {
      flexDirection: "row",
      gap: 16,
      paddingVertical: 8,
    },
    machiCell: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 4,
    },
    markedHai: {
      borderWidth: 2,
      borderRadius: radius.sm,
      padding: 2,
    },
    unmarked: {
      borderColor: "transparent",
    },
    unanswered: {
      fontSize: 14,
      color: colors.surface400,
    },
    panel: {
      borderWidth: PANEL_BORDER,
      borderColor: colors.panel,
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
      backgroundColor: colors.card,
      padding: 12,
    },
    panelBody: {
      gap: 12,
    },
  }),
);
