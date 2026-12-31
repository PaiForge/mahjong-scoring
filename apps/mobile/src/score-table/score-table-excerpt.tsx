import type { TableFormat } from "@mahjong-scoring/core";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { scoreTableExcerpt } from "@mahjong-scoring/features/score-table/excerpt";
import {
  resolveScoreTableFocus,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";
import { tableUsesKiriageMangan } from "@mahjong-scoring/features/score-table/kiriage-mangan";
import { buildScoreGrid } from "@mahjong-scoring/features/score-table/score-grid";

import { TableIcon } from "../components/icons/icons";
import { useFocusAnchor } from "../components/scroll-into-view";
import { useRuleSettingsStore } from "../hooks/use-rule-settings-store";
import { useColors } from "../lib/use-theme";
import { ReferenceLinkButton } from "../practice/components/reference-link-button";
import { HighScoreTable } from "./high-score-table";
import { NormalScoreTable } from "./normal-score-table";

/** 抜粋では数字を隠さない（参照用。セルを押しても何も起きない） */
const NO_HIDDEN_CELLS: Readonly<Record<string, boolean>> = {};

/**
 * 答え合わせの点数の行の下に開く、点数表の抜粋
 * 点数表抜粋
 *
 * 翻数・符の内訳と同じく行のすぐ下に開くので、点数早見表をそのまま
 * （親子・ロンツモ・表示モードの切り替えと全行）載せず、この和了の表の
 * 正解の行とその前後 1 行だけを出す（行は features の `scoreTableExcerpt`）。
 * 正解のセル（満貫以上は区分の行）はハイライトする。どの表か（「子・ツモ」等）の
 * 見出しも、ツモの段の読み方の注記も置かない — 親子・ロンツモは盤面が示して
 * おり、開いた行の下に表以外の行を挟むと行の続きに見えなくなる。段の読み方は
 * 全体のシートが持つ。
 *
 * 表の全体や別の親子・ロンツモを見たいときのために、末尾に「点数表全体を見る」
 * を置き、切り替え付きの点数早見表（シート）を `onOpenFull` で開かせる。
 *
 * 開いたとき、抜粋が画面の下に隠れていればそこまで送る（`nearest`。見えて
 * いれば動かさない）。
 */
export function ScoreTableExcerpt({
  focus,
  onOpenFull,
  linkInset = 16,
  tableFormat = "yonma",
}: {
  /** この和了（正解の親子・ロンツモ・翻・符） */
  readonly focus: ScoreTableFocus;
  /** 切り替え付きの点数早見表の全体を開く */
  readonly onOpenFull: () => void;
  /**
   * 「点数表全体を見る」の右の余白。上の行の値・矢印の右端にそろえる
   * （既定は答え合わせの一覧の行の余白。左右の余白を持たない表の行の下に
   * 置くときは 0）
   */
  readonly linkInset?: number;
  /**
   * 対局の形式（既定は四麻）。三麻の問題の抜粋は、三麻のルールの表（切り上げ
   * 満貫なし・ツモは合計つき）で出す
   */
  readonly tableFormat?: TableFormat;
}) {
  const colors = useColors();
  const t = useTranslations("scoreTable");
  const kiriageMangan = tableUsesKiriageMangan(
    tableFormat,
    useRuleSettingsStore((s) => s.kiriageMangan),
  );
  const target = resolveScoreTableFocus(focus);
  const excerpt = scoreTableExcerpt(target);
  const scoreGrid = useMemo(
    () => buildScoreGrid(focus.role, focus.winType, { kiriageMangan }),
    [focus.role, focus.winType, kiriageMangan],
  );

  // 開いたとき、画面の下に隠れていれば見えるところまで送る
  const { ref, onLayout } = useFocusAnchor("nearest");

  return (
    <View ref={ref} onLayout={onLayout} collapsable={false}>
      {excerpt?.viewMode === "normal" && (
        <NormalScoreTable
          scoreGrid={scoreGrid}
          activeTab={focus.role}
          winType={focus.winType}
          hiddenCells={NO_HIDDEN_CELLS}
          onToggleCell={undefined}
          highlight={target.normalCell}
          fuRows={excerpt.fuRows}
          frame="none"
          tableFormat={tableFormat}
        />
      )}
      {excerpt?.viewMode === "high_score" && (
        <HighScoreTable
          activeTab={focus.role}
          winType={focus.winType}
          hiddenCells={NO_HIDDEN_CELLS}
          onToggleCell={undefined}
          highlightKey={target.highScoreKey}
          rowKeys={excerpt.highScoreKeys}
          frame="none"
          tableFormat={tableFormat}
        />
      )}
      {/* 行の値・矢印と同じ右側に置く（行の右端の余白にそろえる） */}
      <View style={[styles.link, { paddingHorizontal: linkInset }]}>
        <ReferenceLinkButton
          icon={<TableIcon size={14} color={colors.mutedForeground} />}
          label={t("viewFullScoreTable")}
          onPress={onOpenFull}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  link: {
    alignItems: "flex-end",
  },
});
