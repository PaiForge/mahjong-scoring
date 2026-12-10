import { useCallback, useMemo, useRef } from "react";
import { StyleSheet, Text, View, type ViewInstance } from "react-native";
import { useTranslations } from "use-intl";
import { scoreTableExcerpt } from "@mahjong-scoring/features/score-table/excerpt";
import {
  resolveScoreTableFocus,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";
import { buildScoreGrid } from "@mahjong-scoring/features/score-table/score-grid";

import { TableIcon } from "../components/icons/icons";
import { useScrollIntoView } from "../components/scroll-into-view";
import { useRuleSettingsStore } from "../hooks/use-rule-settings-store";
import { colors } from "../lib/theme";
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
 * 正解のセル（満貫以上は区分の行）はハイライトする。切り替えを持たない代わりに
 * どの表かを見出しの 1 行（「子・ロン」）で示し、ツモは段の読み方を添える。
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
}: {
  /** この和了（正解の親子・ロンツモ・翻・符） */
  readonly focus: ScoreTableFocus;
  /** 切り替え付きの点数早見表の全体を開く */
  readonly onOpenFull: () => void;
}) {
  const t = useTranslations("scoreTable");
  const kiriageMangan = useRuleSettingsStore((s) => s.kiriageMangan);
  const target = resolveScoreTableFocus(focus);
  const excerpt = scoreTableExcerpt(target);
  const scoreGrid = useMemo(
    () => buildScoreGrid(focus.role, focus.winType, { kiriageMangan }),
    [focus.role, focus.winType, kiriageMangan],
  );

  const scrollIntoView = useScrollIntoView();
  const ref = useRef<ViewInstance>(null);
  const hasScrolled = useRef(false);
  const onLayout = useCallback(() => {
    if (hasScrolled.current) return;
    hasScrolled.current = true;
    scrollIntoView(ref.current, { block: "nearest" });
  }, [scrollIntoView]);

  return (
    <View
      ref={ref}
      onLayout={onLayout}
      collapsable={false}
      style={styles.container}
    >
      <Text style={styles.caption}>
        {t("excerptCaption", {
          role: t(focus.role),
          winType: t(focus.winType),
        })}
      </Text>
      {/* ツモの 2 段表示（子は上下、親はオール）の読み方を表の直前で補う */}
      {focus.winType === "tsumo" && (
        <Text style={styles.note}>
          {focus.role === "ko" ? t("tsumoNote.ko") : t("tsumoNote.oya")}
        </Text>
      )}
      {excerpt?.viewMode === "normal" && (
        <NormalScoreTable
          scoreGrid={scoreGrid}
          activeTab={focus.role}
          winType={focus.winType}
          hiddenCells={NO_HIDDEN_CELLS}
          onToggleCell={undefined}
          highlight={target.normalCell}
          fuRows={excerpt.fuRows}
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
        />
      )}
      <ReferenceLinkButton
        icon={<TableIcon size={14} color={colors.mutedForeground} />}
        label={t("viewFullScoreTable")}
        onPress={onOpenFull}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
    paddingTop: 4,
  },
  caption: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.surface700,
  },
  note: {
    fontSize: 12,
    color: colors.foreground,
  },
});
