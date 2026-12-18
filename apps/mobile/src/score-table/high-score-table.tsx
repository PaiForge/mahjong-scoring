import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { HIGH_SCORES } from "@mahjong-scoring/core";
import type { Role, WinType } from "@mahjong-scoring/core";
import { highScoreCellId } from "@mahjong-scoring/features/score-table/score-grid";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFrame,
} from "../components/data-table";
import { useTableHighlight } from "../lib/table-highlight";
import { themed } from "../lib/use-theme";
import type { FocusAnchor } from "../components/scroll-into-view";
import { HideableScore } from "./hideable-score";
import { TsumoScore } from "./tsumo-score";

interface HighScoreTableProps {
  readonly activeTab: Role;
  readonly winType: WinType;
  readonly hiddenCells: Readonly<Record<string, boolean>>;
  /** セルタップでの隠す切り替え。省略時はセルがタップを受けない */
  readonly onToggleCell: ((id: string) => void) | undefined;
  /** 注目させる区分（`HIGH_SCORES` の nameKey）。無ければハイライトしない */
  readonly highlightKey: string | undefined;
  /** 注目する行の中身に付ける印（スクロールの的）。省略時は付けない */
  readonly focusAnchor?: FocusAnchor;
  /**
   * 出す区分（`HIGH_SCORES` の nameKey。答え合わせの抜粋）。省略時は全区分
   */
  readonly rowKeys?: readonly string[];
  /** 表の外枠（答え合わせの抜粋は `none`）。省略時は `panel` */
  readonly frame?: DataTableFrame;
}

/**
 * 満貫以上の点数表（種類×翻数×点数。web の `HighScoreTable`）
 * 高打点点数表
 *
 * 点数のセルのタップで数字を隠す（暗記用）。`highlightKey` の区分の行は
 * 淡緑で塗る（web と同じ）。
 */
export function HighScoreTable({
  activeTab,
  winType,
  hiddenCells,
  onToggleCell,
  highlightKey,
  focusAnchor,
  rowKeys,
  frame,
}: HighScoreTableProps) {
  const styles = useStyles();
  const highlightStyles = useTableHighlight();
  const t = useTranslations("scoreTable");
  const isKo = activeTab === "ko";

  const columns: readonly DataTableColumn[] = [
    { label: t("name"), align: "left", flex: 1.2 },
    { label: t("hanSuffix"), align: "right" },
    { label: t("score"), align: "right", flex: 1.2 },
  ];

  const items =
    rowKeys === undefined
      ? HIGH_SCORES
      : HIGH_SCORES.filter((item) => rowKeys.includes(item.nameKey));

  const rows = items.map((item) => {
    const cellId = highScoreCellId(activeTab, winType, item.nameKey);
    const name = (
      <Text key="name" style={styles.name}>
        {t(item.nameKey)}
      </Text>
    );
    return [
      item.nameKey === highlightKey && focusAnchor !== undefined ? (
        <View
          key="name"
          ref={focusAnchor.ref}
          onLayout={focusAnchor.onLayout}
          collapsable={false}
        >
          {name}
        </View>
      ) : (
        name
      ),
      <Text key="han" style={styles.han}>
        {item.han}
        {t("hanSuffix")}
      </Text>,
      <HideableScore
        key="score"
        hidden={hiddenCells[cellId] === true}
        onToggle={
          onToggleCell === undefined ? undefined : () => onToggleCell(cellId)
        }
      >
        {winType === "ron" ? (
          <Text style={styles.score}>{isKo ? item.ronKo : item.ronOya}</Text>
        ) : (
          <TsumoScore
            payment={isKo ? item.tsumoKo : item.tsumoOya}
            textStyle={styles.score}
          />
        )}
      </HideableScore>,
    ];
  });

  return (
    <DataTable
      frame={frame}
      columns={columns}
      rows={rows}
      cellStyle={(row) =>
        items[row]?.nameKey === highlightKey ? highlightStyles.cell : undefined
      }
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    name: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.surface900,
    },
    han: {
      fontSize: 14,
      color: colors.surface600,
      textAlign: "right",
    },
    score: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.foreground,
      textAlign: "right",
    },
  }),
);
