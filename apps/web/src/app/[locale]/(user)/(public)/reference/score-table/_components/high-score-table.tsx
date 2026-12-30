"use client";

import { highScoreCellId } from "@mahjong-scoring/features/score-table/score-grid";
import type { RefObject } from "react";
import { useTranslations } from "next-intl";
import { HIGH_SCORES, getTsumoTotal } from "@mahjong-scoring/core";
import type { Role, TableFormat, WinType } from "@mahjong-scoring/core";
import {
  DataTable,
  DataTableHeaderCell,
} from "@/app/[locale]/(user)/_components/data-table";
import { TABLE_HIGHLIGHT_CELL_CLASS } from "@/app/[locale]/(user)/_components/_lib/table-highlight";
import { TsumoScore } from "./tsumo-score";

interface HighScoreTableProps {
  readonly activeTab: Role;
  readonly winType: WinType;
  readonly hiddenCells: Readonly<Record<string, boolean>>;
  /** ハイライト対象の区分キー（HIGH_SCORES の nameKey）。未指定ならハイライトなし */
  readonly highlightKey: string | undefined;
  /** ハイライト対象の行に付ける ref（スクロールの的）。省略時は付けない */
  readonly highlightRef?: RefObject<HTMLTableCellElement | null>;
  /** セルタップでのぼかし切り替え。省略時はセルを非インタラクティブにする */
  readonly onToggleCell: ((id: string) => void) | undefined;
  /**
   * 出す区分の行（HIGH_SCORES の nameKey。答え合わせの抜粋）。省略時は全行
   */
  readonly rowKeys?: readonly string[];
  /** 表の外枠（答え合わせの抜粋は `none`）。省略時は `panel` */
  readonly frame?: "panel" | "none";
  /**
   * 対局の形式（既定は四麻）。三麻のツモの表では「合計」の列を足し、四麻の
   * 合計を小さく並べる（1 人ぶんの数字は四麻と同じで、違うのは合計だけ）
   */
  readonly tableFormat?: TableFormat;
}

/**
 * 満貫以上の点数表（種類×翻数×点数）
 * 高打点点数表
 *
 * セルのタップでぼかし表示を切り替える（暗記用）。
 * highlightKey で指定された区分の行はハイライトし、初期表示時に
 * 画面中央へスクロールされる。青は「参照している場所」を指す色
 * （NormalScoreTable のセルハイライトと同系）。
 */
export function HighScoreTable({
  activeTab,
  winType,
  hiddenCells,
  highlightKey,
  highlightRef,
  onToggleCell,
  rowKeys,
  frame,
  tableFormat = "yonma",
}: HighScoreTableProps) {
  const t = useTranslations("scoreTable");
  const isKo = activeTab === "ko";
  const showsSanmaTotal = tableFormat === "sanma" && winType === "tsumo";
  const items =
    rowKeys === undefined
      ? HIGH_SCORES
      : HIGH_SCORES.filter((item) => rowKeys.includes(item.nameKey));

  return (
    <DataTable
      frame={frame}
      header={
        <>
          <DataTableHeaderCell align="left">{t("name")}</DataTableHeaderCell>
          <DataTableHeaderCell align="right">
            {/* 接尾辞は数に連結する語で、英語は先頭に空白を持つ（" han"）。見出しでは落とす */}
            {t("hanSuffix").trim()}
          </DataTableHeaderCell>
          <DataTableHeaderCell align="right">{t("score")}</DataTableHeaderCell>
          {showsSanmaTotal && (
            <DataTableHeaderCell align="right">
              {t("sanma.total")}
            </DataTableHeaderCell>
          )}
        </>
      }
    >
      {items.map((item) => {
        const cellId = highScoreCellId(activeTab, winType, item.nameKey);
        const isHidden = !!hiddenCells[cellId];
        const isHighlighted = item.nameKey === highlightKey;
        const tsumo = isKo ? item.tsumoKo : item.tsumoOya;

        return (
          <tr
            key={item.nameKey}
            className={isHighlighted ? TABLE_HIGHLIGHT_CELL_CLASS : "bg-card"}
          >
            <td
              ref={isHighlighted ? highlightRef : undefined}
              className="px-4 py-3 text-surface-900 font-medium whitespace-nowrap"
            >
              {t(item.nameKey)}
            </td>
            <td className="px-4 py-3 text-right text-surface-600 whitespace-nowrap">
              {item.han}
              {t("hanSuffix")}
            </td>
            <td
              className={`px-4 py-3 text-right${
                onToggleCell === undefined ? "" : " cursor-pointer select-none"
              }`}
              onClick={
                onToggleCell === undefined
                  ? undefined
                  : () => onToggleCell(cellId)
              }
            >
              <span
                className={`font-semibold text-foreground ${
                  isHidden ? "blur-md" : ""
                }`}
              >
                {winType === "ron" ? (
                  isKo ? (
                    item.ronKo
                  ) : (
                    item.ronOya
                  )
                ) : (
                  <TsumoScore payment={tsumo} />
                )}
              </span>
            </td>
            {/* 合計は暗記用のぼかしの対象にしない（隠して思い出すのは 1 人ぶんの数字） */}
            {showsSanmaTotal && (
              <td className="py-3 pr-4 text-right">
                {/* 列が 1 つ増えるぶん、狭い幅（モーダル）で折り返さないよう詰める */}
                <span className="inline-flex flex-col items-end leading-tight whitespace-nowrap">
                  <span className="font-semibold text-foreground">
                    {getTsumoTotal(tsumo, "sanma")}
                  </span>
                  <span className="text-[0.625rem] text-surface-500">
                    {t("sanma.yonmaTotal", {
                      total: String(getTsumoTotal(tsumo)),
                    })}
                  </span>
                </span>
              </td>
            )}
          </tr>
        );
      })}
    </DataTable>
  );
}
