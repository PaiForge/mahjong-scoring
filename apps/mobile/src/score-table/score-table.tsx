import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  type Role,
  type TableFormat,
  type WinType,
} from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import type { ScoreTableFocus } from "@mahjong-scoring/features/score-table/focus";
import { tableUsesKiriageMangan } from "@mahjong-scoring/features/score-table/kiriage-mangan";
import { buildScoreGrid } from "@mahjong-scoring/features/score-table/score-grid";
import { useScoreTableOptions } from "@mahjong-scoring/features/score-table/use-score-table-options";
import { useScoreTableSelection } from "@mahjong-scoring/features/score-table/use-score-table-selection";

import { useFocusAnchor } from "../components/scroll-into-view";
import { ToggleGroup } from "../components/toggle-group";
import { useRuleSettingsStore } from "../hooks/use-rule-settings-store";
import { useLinkStyles } from "../lib/link-styles";
import { themed } from "../lib/use-theme";
import { SanmaRulesSheet } from "../sanma/sanma-rules-sheet";
import { HighScoreTable } from "./high-score-table";
import { KiriageManganNote } from "./kiriage-mangan-note";
import { NormalScoreTable } from "./normal-score-table";

interface ScoreTableProps {
  /**
   * 注目させる和了。親子・ロンツモのタブと表示モードの初期値になり、
   * 該当セル（満貫以上なら区分行）をハイライトして、囲んでいる
   * `ScrollIntoViewScrollView` の中央までスクロールする。タブを focus と
   * 別の組へ切り替えている間、ハイライトは出さない
   */
  readonly focus?: ScoreTableFocus;
  /** focus なしでタブ初期値だけ指定する場合の親/子 */
  readonly initialRole?: Role;
  /** focus なしでタブ初期値だけ指定する場合のロン/ツモ */
  readonly initialWinType?: WinType;
  /**
   * 開いたときの対局の形式（既定は四麻）。三麻の練習の答え合わせから開くときに
   * 三麻を渡す。開いたまま値が変わったら（タブは残るので、ホームでモードを
   * 切り替えたとき）、表の中で選んだ形式を捨ててこの値に合わせる
   */
  readonly initialTableFormat?: TableFormat;
  /**
   * セルタップで数字を隠す切り替え（暗記用）を有効にするか。
   * 答え合わせの参照用では誤タップで数字が消えないよう無効にする。
   */
  readonly blurToggleEnabled?: boolean;
  /**
   * 切り替えの帯と表の描画を外へ渡す。帯を画面のスクロールに追従させるには
   * スクロールの直接の子として置く必要がある（`stickyHeaderIndices`）。
   * 省略時は縦に並べて返す。
   */
  readonly renderLayout?: (parts: ScoreTableParts) => ReactNode;
  /**
   * 表の中のリンク（切り上げ満貫の設定）で別の画面へ移る直前に呼ぶ。
   * シートに載せて開いたときに、移動先の上にシートが残らないよう閉じる
   */
  readonly onLeave?: () => void;
}

/** 点数早見表を組む部品 */
interface ScoreTableParts {
  /** 親子・ロンツモ・表示モードの切り替え */
  readonly controls: ReactNode;
  /** ツモの凡例・表・切り上げ満貫の注記 */
  readonly body: ReactNode;
}

/**
 * 点数早見表のコンテナ（web の `ScoreTable`）
 * 点数早見表
 *
 * 親子・ツモロン・表示モードの切り替え状態（features の `useScoreTableSelection`）と
 * 点数グリッドの計算を持ち、
 * 表本体の描画は NormalScoreTable / HighScoreTable に委譲する。
 * 練習の答え合わせから開いたときは `focus` で正解のセルを指す（web と同じ）。
 *
 * 四麻 / 三麻の切り替えを先頭に置き、三麻ではツモの表に受け取る合計を足す。
 * 三麻のあいだは切り上げ満貫を端末の設定から読まず、表の下にどのルールの表かと
 * 三麻のルールの説明への入口を出す（考え方の全文は web の `ScoreTable` の
 * `@design`）。選んだ形式は保存しない。
 */
export function ScoreTable({
  focus,
  initialRole = "ko",
  initialWinType = "ron",
  initialTableFormat = "yonma",
  blurToggleEnabled = true,
  renderLayout,
  onLeave,
}: ScoreTableProps) {
  const styles = useStyles();
  const links = useLinkStyles();
  const t = useTranslations("scoreTable");
  const tCommon = useTranslations("common");
  const { formatOptions } = useTableFormatOptions();
  const [tableFormat, setTableFormat] = useState(initialTableFormat);
  const [appliedFormat, setAppliedFormat] = useState(initialTableFormat);
  if (appliedFormat !== initialTableFormat) {
    setAppliedFormat(initialTableFormat);
    setTableFormat(initialTableFormat);
  }
  const isSanma = tableFormat === "sanma";
  const [showSanmaRules, setShowSanmaRules] = useState(false);
  const {
    focusTarget,
    activeTab,
    setActiveTab,
    winType,
    setWinType,
    viewMode,
    setViewMode,
    isKo,
    isFocusView,
    hiddenCells,
    toggleCell,
  } = useScoreTableSelection({
    focus,
    initialRole,
    initialWinType,
    initialViewMode: "normal",
  });
  const { roleOptions, winTypeOptions, viewModeOptions } =
    useScoreTableOptions();
  const kiriageMangan = tableUsesKiriageMangan(
    tableFormat,
    useRuleSettingsStore((s) => s.kiriageMangan),
  );

  // 注目セルが置かれたら一度だけ中央へ寄せる
  const focusAnchor = useFocusAnchor();

  /** 符・翻の点数計算結果グリッド（親子 / ロンツモ / 切り上げ満貫設定に依存） */
  const scoreGrid = useMemo(
    () => buildScoreGrid(activeTab, winType, { kiriageMangan }),
    [activeTab, winType, kiriageMangan],
  );

  const onToggleCell = blurToggleEnabled ? toggleCell : undefined;

  const controls = (
    <View style={styles.controlsWrap}>
      {/* 狭い画面ではグループ単位で折り返す */}
      <View style={styles.controls}>
        <View style={styles.control}>
          <ToggleGroup
            groups={[formatOptions]}
            selected={tableFormat}
            onSelect={setTableFormat}
            testID="score-table-format"
          />
        </View>
        <View style={styles.control}>
          <ToggleGroup
            groups={[roleOptions]}
            selected={activeTab}
            onSelect={setActiveTab}
          />
        </View>
        <View style={styles.control}>
          <ToggleGroup
            groups={[winTypeOptions]}
            selected={winType}
            onSelect={setWinType}
          />
        </View>
        <View style={styles.control}>
          <ToggleGroup
            groups={[viewModeOptions]}
            selected={viewMode}
            onSelect={setViewMode}
          />
        </View>
      </View>
    </View>
  );

  const body = (
    <View style={styles.body}>
      {/* ツモの2段表示（子は上下、親はオール）の読み方を表の直前で補う */}
      {winType === "tsumo" && (
        <Text style={styles.note}>
          {isKo ? t("tsumoNote.ko") : t("tsumoNote.oya")}
        </Text>
      )}
      {winType === "tsumo" && isSanma && (
        <Text style={styles.note}>{t("sanma.tsumoNote")}</Text>
      )}
      {viewMode === "normal" ? (
        <NormalScoreTable
          scoreGrid={scoreGrid}
          activeTab={activeTab}
          winType={winType}
          hiddenCells={hiddenCells}
          onToggleCell={onToggleCell}
          highlight={isFocusView ? focusTarget.normalCell : undefined}
          focusAnchor={focusAnchor}
          tableFormat={tableFormat}
        />
      ) : (
        <HighScoreTable
          activeTab={activeTab}
          winType={winType}
          hiddenCells={hiddenCells}
          onToggleCell={onToggleCell}
          highlightKey={isFocusView ? focusTarget.highScoreKey : undefined}
          focusAnchor={focusAnchor}
          tableFormat={tableFormat}
        />
      )}
      {/* 表の下の脚注。三麻はどのルールの表かと説明への入口、四麻は切り上げ満貫の
          設定（動かすのは符×翻の表だけなので、満貫+ の表では出さない） */}
      {isSanma ? (
        <View style={styles.sanmaFootnote}>
          <Text style={[styles.footnoteText, styles.note]}>
            {t("sanma.status")}
          </Text>
          <Text
            accessibilityRole="button"
            onPress={() => setShowSanmaRules(true)}
            style={[styles.footnoteText, links.inline]}
            testID="score-table-sanma-rules"
          >
            {tCommon("sanma.help.open")}
          </Text>
        </View>
      ) : (
        viewMode === "normal" && (
          <KiriageManganNote enabled={kiriageMangan} onLeave={onLeave} />
        )
      )}
      <SanmaRulesSheet
        isOpen={showSanmaRules}
        onClose={() => setShowSanmaRules(false)}
      />
    </View>
  );

  if (renderLayout !== undefined) return renderLayout({ controls, body });
  return (
    <View style={styles.stack}>
      {controls}
      {body}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    stack: {
      gap: 4,
    },
    controlsWrap: {
      // 追従中に下の表が透けないよう地で塗る
      backgroundColor: colors.card,
      paddingBottom: 12,
    },
    controls: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    control: {
      flexShrink: 0,
    },
    body: {
      gap: 8,
    },
    note: {
      fontSize: 12,
      color: colors.foreground,
    },
    // 切り上げ満貫の脚注（`KiriageManganNote`）と同じ組み方
    sanmaFootnote: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "baseline",
      justifyContent: "space-between",
      columnGap: 12,
      rowGap: 4,
    },
    footnoteText: {
      fontSize: 12,
      lineHeight: 20,
    },
  }),
);
