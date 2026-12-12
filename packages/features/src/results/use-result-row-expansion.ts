"use client";

import { useCallback, useState } from "react";

import type { BreakdownKind } from "./breakdown-tabs";

/**
 * 答え合わせの一覧で、押すと行のすぐ下に中身を開く行
 *
 * 翻数・符の行はその内訳、点数の行は点数表の抜粋を開く。
 */
export type ExpandableResultRow = BreakdownKind | "score";

/** 答え合わせの一覧の行ごとの開閉 */
export interface ResultRowExpansion {
  /** その行の中身が開いているか */
  readonly isExpanded: (row: ExpandableResultRow) => boolean;
  /** その行を開閉する（ほかの行の開閉は変えない） */
  readonly toggle: (row: ExpandableResultRow) => void;
}

/**
 * 答え合わせの一覧の行ごとの開閉を持つフック
 * 結果行の開閉状態
 *
 * アプリと、スマホ幅の web の答え合わせ（どちらも `ResultDisplay` の一覧の形）が
 * 共有する。行は別々に開閉し、翻数と符の内訳を両方開いて見比べられる。既定で
 * 閉じ、不正解でも勝手に開かない（開いたままだと直下の「次の問題へ」が
 * 押し出され、盤面の丈が問題ごとに変わる）。問題が変わったら閉じた状態に戻す
 * のは、置く側の作り直し（`key`）で保つ。
 *
 * デスクトップ幅の web は行ごとに開かず、表の下の 1 つの展開エリアにまとめる
 * （`useBreakdownPanelState`）。
 */
export function useResultRowExpansion(): ResultRowExpansion {
  const [expandedRows, setExpandedRows] = useState<
    ReadonlySet<ExpandableResultRow>
  >(() => new Set());
  const isExpanded = useCallback(
    (row: ExpandableResultRow) => expandedRows.has(row),
    [expandedRows],
  );
  const toggle = useCallback(
    (row: ExpandableResultRow) =>
      setExpandedRows((prev) => {
        const next = new Set(prev);
        if (next.has(row)) next.delete(row);
        else next.add(row);
        return next;
      }),
    [],
  );
  return { isExpanded, toggle };
}
