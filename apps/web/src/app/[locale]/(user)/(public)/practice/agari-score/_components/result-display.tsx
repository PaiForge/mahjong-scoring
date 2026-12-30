"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useAllowDoubleYakuman } from "@/app/_hooks/use-rule-settings-store";
import { useYakuOrder } from "@/app/_hooks/use-yaku-order-store";
import { formatHan } from "@mahjong-scoring/features/practice/score/format-answer";
import { questionAllowsDoubleYakuman } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { buildSanmaResultNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import { resolveScoreResultView } from "@mahjong-scoring/features/results/score-result-view";
import { buildScoreResultValueRows } from "@mahjong-scoring/features/results/score-result-rows";
import { resolveYakuCheatsheetName } from "@mahjong-scoring/features/yaku/examples";
import { useYakuCheatsheetState } from "@mahjong-scoring/features/yaku/use-yaku-cheatsheet-state";
import { useFuHanOrder } from "@/app/_hooks/use-display-settings-store";
import { ScoreTableModal } from "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-modal";
import { useIsCompactViewport } from "@/app/_hooks/use-is-compact-viewport";
import { FuPracticeEntries } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { PracticeEntryRows } from "./practice-entry-rows";
import { ResultListLayout } from "./result-list-layout";
import { ResultTableLayout } from "./result-table-layout";
import { YakuCheatsheetModal } from "./yaku-cheatsheet-modal";
import { scoreTableFocusOfQuestion } from "@mahjong-scoring/features/score-table/focus";
import { useScoreTableModal } from "@mahjong-scoring/features/score-table/use-score-table-modal";
import type { ResultDisplayProps } from "@mahjong-scoring/features/results/result-display-props";

/**
 * 回答結果表示コンポーネント
 * 結果表示
 *
 * `userAnswer` / `result` が無い場合は無回答の正解開示として描画する。
 * 「あなたの回答」列は落とさず各行に未回答の印を出す — 列数を変えると
 * 正解の列が中央へ動き、回答したときと開示したときで同じ値を別の場所に
 * 探すことになる。
 *
 * 形は幅で 2 つある。デスクトップ幅は 3 列の表（{@link ResultTableLayout}。
 * 内訳は表の下の 1 つの展開エリア）、スマホ幅（{@link useIsCompactViewport}）は
 * アプリと同じく項目ごとに 1 行の一覧（{@link ResultListLayout}。押した行の
 * すぐ下に内訳・点数表の抜粋を開く）。この部品は何を出すか（役の振り分け・
 * 行の値・内訳の並び）とモーダル（役一覧・点数表）だけを持ち、並べ方と開閉の
 * 状態は形の側が持つ。幅が境目をまたぐと形ごと作り直され、開閉は閉じた状態に戻る。
 *
 * 問題が変わったら閉じた状態に戻すのは、置く側がこの部品を問題ごとに
 * 作り直すことで保つ。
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
   * 答え合わせの面の末尾（内訳の入口の下）に区切り線を挟んで置くもの。手牌パターンの
   * 注意書き（`AgariTehaiPatternNotes` を `flush` で）を渡す。面の外に置くと、表の
   * 面から外れた地の文に見えて目に留まらない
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
  // 三麻の補足（ツモの合計と四麻との差・抜いた北がドラになること）を表の下に添える
  const sanmaNotes = buildSanmaResultNotes(question, t);
  // 点数表モーダル。値（点数・内訳の翻数と符）を押したときだけ正解のセルを
  // ハイライトする（表への補助リンクからは素の表を開く）。
  const scoreTable = useScoreTableModal();

  // 役の振り分け・内訳の並び・符の行の有無・判定の見せ方はモバイルと共有する
  const view = resolveScoreResultView({
    question,
    userAnswer,
    result,
    requireHanFu,
    requireFuForMangan,
    yakuOrder: useYakuOrder(),
    fuHanOrder: useFuHanOrder(),
  });
  const { correctYakuNames } = view;

  // 役一覧モーダル。成立役の印は早見表の項目名に解決してから付ける（「役牌 白」は
  // 「役牌」のカードに印が付く）。役をタップしたときはその役へ着地させ、一覧全体を
  // 見たいときは役を渡さずに先頭から開く。
  const yakuList = useYakuCheatsheetState(correctYakuNames);
  const openYakuList = (yakuName?: string) =>
    yakuList.openAt(
      yakuName === undefined ? undefined : resolveYakuCheatsheetName(yakuName),
    );

  // 点数表モーダルに渡す「正解の位置」。満貫以上（5翻〜）では符は
  // 使われず、区分行のハイライトに解決される（resolveScoreTableFocus）。
  const scoreTableFocus = scoreTableFocusOfQuestion(question);
  // 点数表（抜粋とモーダル）は問題と同じ形式で開く
  const tableFormat = question.sanma === undefined ? "yonma" : "sanma";

  const hanDisplay = (hanValue: number) =>
    formatHan(hanValue, { t, exactHan, allowDoubleYakuman });
  // 翻数・符・点数の行の値（回答・正解の支払いの表記・区分名）はモバイルと共有する
  const rows = buildScoreResultValueRows(view, answer, {
    t,
    tScoreTable,
    exactHan,
    allowDoubleYakuman,
    answerSummary,
  });

  // 形はビューポートの幅で選ぶ。何を出すか・モーダルの開き方は上で 1 度だけ
  // 決め、どちらの形にも同じものを渡す
  const Layout = useIsCompactViewport() ? ResultListLayout : ResultTableLayout;

  return (
    <div className="space-y-4">
      <Layout
        embedded={embedded}
        requireYaku={requireYaku}
        view={view}
        rows={rows}
        answer={answer}
        fuDetails={question.fuDetails}
        fuPractice={
          <FuPracticeEntries question={question} Rows={PracticeEntryRows} />
        }
        hanDisplay={hanDisplay}
        scoreTableFocus={scoreTableFocus}
        tableFormat={tableFormat}
        onOpenYakuList={openYakuList}
        onOpenScoreTable={scoreTable.open}
        notes={notes}
      />

      {/* 三麻の補足。回答欄は四麻と同じ「子から / 親から」のままなので、
          受け取る合計が四麻より少ないことはここで必ず見せる。本筋（表）の隣に
          置く補助の面で、正誤の色は使わない */}
      {sanmaNotes && (
        <div className="space-y-1 rounded-panel border border-panel bg-brand-subtle px-4 py-3 text-sm">
          {sanmaNotes.tsumoTotal && (
            <p className="font-bold">{sanmaNotes.tsumoTotal}</p>
          )}
          {sanmaNotes.tsumoLoss && (
            <p className="text-xs text-surface-700">{sanmaNotes.tsumoLoss}</p>
          )}
          {sanmaNotes.nukiPeiIsDora && (
            <p className="text-xs text-surface-700">
              {sanmaNotes.nukiPeiIsDora}
            </p>
          )}
        </div>
      )}

      <ScoreTableModal
        isOpen={scoreTable.isOpen}
        onClose={scoreTable.close}
        tab={scoreTableFocus}
        highlight={scoreTable.highlighted ? scoreTableFocus : undefined}
        tableFormat={tableFormat}
      />

      <YakuCheatsheetModal
        isOpen={yakuList.isOpen}
        onClose={yakuList.close}
        markedYakuNames={yakuList.markedYakuNames}
        focusedYakuName={yakuList.focusedYakuName}
      />
    </div>
  );
}
