import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import type {
  MachiCellAnswer,
  TenpaiScoreQuestion,
  UserAnswer,
} from "@mahjong-scoring/core";
import type { MachiCellRef } from "@mahjong-scoring/features/practice/tenpai-score/cell-ref";
import {
  CELL_COLUMNS,
  resolveCellsPhaseView,
  type CellColumn,
} from "@mahjong-scoring/features/practice/tenpai-score/cells-phase";
import type { ScorePracticeModeFlags } from "@mahjong-scoring/features/practice/score/generator-options";

import { useFooterAction } from "../../../components/footer-action";
import { radius } from "../../../lib/theme";
import { themed } from "../../../lib/use-theme";
import { QuestionPrompt } from "../../components/question-prompt";
import { ScorePracticeAnswerForm } from "../agari-score/score-practice-answer-form";
import { WaitCellGrid } from "./wait-cell-grid";

/**
 * 最後のマスを当てはめてから、帯の「回答する」を受け付けるまでの時間（ms）
 *
 * 「選んだマスに当てはめる」と「回答する」は帯の同じ位置で入れ替わるので、
 * 当てはめるつもりの連打の 2 回目が答え合わせまで進めてしまう。連打の間隔より
 * 長く、文言が替わったのを見て押し直すのにかかる時間より短い値にする。
 */
const SUBMIT_GUARD_MS = 500;

/**
 * 待ち × ツモ/ロン のマスに点数を当てはめる段階（`cells`。web の `TenpaiCellsPhase`）
 * マス回答の段階
 *
 * 当てはめると表の塊が組み変わり、回答欄も入れ替わる。押した位置に
 * 留まると表もボタンも画面外になるので、盤面の先頭へ戻す。
 *
 * 画面の下端の帯は、マスを選んでいる間は「選んだマスに当てはめる」、選んで
 * いなければ 1 問の答えを送る「回答する」を同じ位置に出す。「回答する」はマスを
 * 選んでいる間は押させない（入力の途中で古い回答のまま答え合わせに進まない
 * ため）ので、帯に置いたままにすると、入力を終えた人に見える
 * のが押せないボタンだけになり、画面の外にある「当てはめる」を押し忘れる。
 * 入力が揃ったら「当てはめる」まで自動でスクロールする案は採らない — 役は空でも
 * 揃ったとみなすので、役を選ぶ前や入力を直している途中に画面が動く。
 */
export function CellsPhase({
  question,
  cellAnswers,
  selectedCells,
  questionSeq,
  draftSeq,
  modeFlags,
  isOya,
  formatAnswer,
  scrollToTop,
  onToggleCell,
  onAssign,
  onSubmit,
}: {
  readonly question: TenpaiScoreQuestion;
  readonly cellAnswers: Readonly<Record<string, MachiCellAnswer>>;
  readonly selectedCells: readonly MachiCellRef[];
  /** 出題ごとに増える連番（回答欄の key） */
  readonly questionSeq: number;
  /** 列ごとの回答欄を作り直す連番（当てはめた列だけ増える） */
  readonly draftSeq: Readonly<Record<CellColumn, number>>;
  readonly modeFlags: ScorePracticeModeFlags;
  readonly isOya: boolean;
  readonly formatAnswer: (answer: MachiCellAnswer, isTsumo: boolean) => string;
  readonly scrollToTop: () => void;
  readonly onToggleCell: (cell: MachiCellRef) => void;
  readonly onAssign: (answer: MachiCellAnswer) => void;
  readonly onSubmit: () => void;
}) {
  const t = useTranslations("tenpaiScore");
  const styles = useStyles();
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } = modeFlags;
  const { remaining, selectedIsTsumo, isSelecting, prefill } =
    resolveCellsPhaseView(question, selectedCells, cellAnswers);

  const lastAssignedAt = useRef(0);
  const handleAssignScore = (answer: UserAnswer) => {
    lastAssignedAt.current = Date.now();
    scrollToTop();
    onAssign({ kind: "score", answer });
  };
  const handleAssignNoYaku = () => {
    scrollToTop();
    onAssign({ kind: "noYaku" });
  };
  const handleSubmit = () => {
    if (Date.now() - lastAssignedAt.current < SUBMIT_GUARD_MS) return;
    scrollToTop();
    onSubmit();
  };

  // 帯のボタンの上に添える一言。どちらのボタンにも同じものを添え、何も無いときも
  // 行の高さを残す（帯の丈を変えない）
  const footerNote =
    remaining > 0
      ? t("cells.remaining", { count: remaining })
      : isSelecting
        ? t("cells.selecting")
        : "";
  // マスを選んでいる間は登録を外し、回答欄が「選んだマスに当てはめる」を帯に出す
  useFooterAction(
    isSelecting
      ? undefined
      : {
          label: t("cells.submit"),
          onPress: handleSubmit,
          disabled: remaining > 0,
          note: footerNote,
          testID: "cells-submit",
        },
  );

  return (
    <View style={styles.stage}>
      <QuestionPrompt>{t("cells.prompt")}</QuestionPrompt>

      <WaitCellGrid
        question={question}
        cellAnswers={cellAnswers}
        selectedCells={selectedCells}
        formatAnswer={formatAnswer}
        onToggleCell={onToggleCell}
      />

      {/* 回答欄はマスを選んだときだけ見せる。列（ツモ / ロン）ごとに 1 つ
          ずつ、1 問の間ずっと mount したまま出し入れする — 選択を解いた・
          別の列を押したの拍子に作り直すと、誤タップ 1 回で入力が失われる。
          作り直すのは当てはめたとき（draftSeq）と次の問題（questionSeq）
          だけ（web と同じ） */}
      {CELL_COLUMNS.map((column) => {
        const isTsumo = column === "tsumo";
        const isShown = selectedIsTsumo === isTsumo;
        return (
          <View
            key={column}
            style={[styles.formPanel, !isShown && styles.hidden]}
          >
            <ScorePracticeAnswerForm
              key={`${questionSeq}:${draftSeq[column]}`}
              onSubmit={handleAssignScore}
              isTsumo={isTsumo}
              isOya={isOya}
              requireYaku={requireYaku}
              requireHanFu={requireHanFu}
              exactHan={exactHan}
              requireFuForMangan={requireFuForMangan}
              submitLabel={t("cells.assign")}
              // 隠れている列の欄は帯に登録しない
              submitInFooter={isShown}
              footerNote={footerNote}
              prefill={isShown ? prefill : undefined}
              // 「役なし」はロンにしか無い回答なので、ロンの欄にだけ出す
              reserveYakuRow
              noYaku={
                isTsumo
                  ? undefined
                  : {
                      label: t("cells.noYaku"),
                      onSelect: handleAssignNoYaku,
                    }
              }
            />
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    stage: {
      gap: 16,
    },
    formPanel: {
      borderRadius: radius.lg,
      backgroundColor: colors.surface50,
      padding: 16,
    },
    hidden: {
      display: "none",
    },
  }),
);
