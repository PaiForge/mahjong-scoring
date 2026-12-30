import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { HIGH_SCORES, getTsumoTotal } from "@mahjong-scoring/core";
import type { Role, TableFormat, WinType } from "@mahjong-scoring/core";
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
  /**
   * 対局の形式（既定は四麻）。三麻のツモの表では「合計」の列を足し、四麻の
   * 合計を小さく並べる
   */
  readonly tableFormat?: TableFormat;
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
  tableFormat = "yonma",
}: HighScoreTableProps) {
  const styles = useStyles();
  const highlightStyles = useTableHighlight();
  const t = useTranslations("scoreTable");
  const isKo = activeTab === "ko";
  const showsSanmaTotal = tableFormat === "sanma" && winType === "tsumo";

  const columns: readonly DataTableColumn[] = [
    { label: t("name"), align: "left", flex: 1.2 },
    { label: t("hanSuffix"), align: "right" },
    { label: t("score"), align: "right", flex: 1.2 },
    ...(showsSanmaTotal
      ? [
          {
            label: t("sanma.total"),
            align: "right",
            flex: 1.2,
          } satisfies DataTableColumn,
        ]
      : []),
  ];

  const items =
    rowKeys === undefined
      ? HIGH_SCORES
      : HIGH_SCORES.filter((item) => rowKeys.includes(item.nameKey));

  const rows = items.map((item) => {
    const cellId = highScoreCellId(activeTab, winType, item.nameKey);
    const tsumo = isKo ? item.tsumoKo : item.tsumoOya;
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
          <TsumoScore payment={tsumo} textStyle={styles.score} />
        )}
      </HideableScore>,
      // 合計は暗記用に隠す対象にしない（隠して思い出すのは 1 人ぶんの数字）
      ...(showsSanmaTotal
        ? [
            <View key="total" style={styles.total}>
              <Text style={styles.score}>{getTsumoTotal(tsumo, "sanma")}</Text>
              <Text style={styles.yonmaTotal}>
                {t("sanma.yonmaTotal", {
                  total: String(getTsumoTotal(tsumo)),
                })}
              </Text>
            </View>,
          ]
        : []),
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
    total: {
      alignItems: "flex-end",
    },
    yonmaTotal: {
      fontSize: 10,
      lineHeight: 12,
      color: colors.surface500,
    },
  }),
);
