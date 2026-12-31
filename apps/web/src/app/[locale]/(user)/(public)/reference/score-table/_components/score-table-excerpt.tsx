"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { useIsClient } from "@/app/_hooks/use-is-client";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { ReferenceLinkButton } from "@/app/[locale]/(user)/_components/reference-link-button";
import { TableIcon } from "@/app/[locale]/(user)/_components/icons/table-icon";
import { scoreTableExcerpt } from "@mahjong-scoring/features/score-table/excerpt";
import {
  resolveScoreTableFocus,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";
import { tableUsesKiriageMangan } from "@mahjong-scoring/features/score-table/kiriage-mangan";
import { buildScoreGrid } from "@mahjong-scoring/features/score-table/score-grid";
import type { TableFormat } from "@mahjong-scoring/core";
import { HighScoreTable } from "./high-score-table";
import { NormalScoreTable } from "./normal-score-table";

/** 抜粋では数字を隠さない（参照用。セルを押しても何も起きない） */
const NO_HIDDEN_CELLS: Readonly<Record<string, boolean>> = {};

/**
 * 答え合わせの点数の行の下に開く、点数表の抜粋（アプリの `ScoreTableExcerpt` と同じ形）
 * 点数表抜粋
 *
 * スマホ幅の答え合わせでは、翻数・符の内訳と同じく点数の行のすぐ下に開く。
 * 点数早見表をそのまま（親子・ロンツモ・表示モードの切り替えと全行）載せず、
 * この和了の表の正解の行とその前後 1 行だけを出す（行は features の
 * `scoreTableExcerpt`）。正解のセル（満貫以上は区分の行）はハイライトする。
 * どの表か（「子・ツモ」等）の見出しも、ツモの段の読み方の注記も置かない —
 * 親子・ロンツモは盤面が示しており、開いた行の下に表以外の行を挟むと行の
 * 続きに見えなくなる。段の読み方は全体のモーダルが持つ。
 *
 * 表の全体や別の親子・ロンツモを見たいときのために、末尾に「点数表全体を見る」
 * を置き、切り替え付きの点数早見表（モーダル）を `onOpenFull` で開かせる。
 *
 * 開いたとき、抜粋が画面の下に隠れていればそこまで送る（`nearest`。見えて
 * いれば動かさない）。
 */
export function ScoreTableExcerpt({
  focus,
  onOpenFull,
  insetLink = true,
  tableFormat = "yonma",
}: {
  /** この和了（正解の親子・ロンツモ・翻・符） */
  readonly focus: ScoreTableFocus;
  /** 切り替え付きの点数早見表の全体を開く */
  readonly onOpenFull: () => void;
  /**
   * 「点数表全体を見る」の右に答え合わせの一覧の行と同じ余白を空けるか
   * （既定 true）。左右の余白を持たない表の行の下に置くときは false にして、
   * 上の行の矢印の右端にそろえる
   */
  readonly insetLink?: boolean;
  /**
   * 対局の形式（既定は四麻）。三麻の問題の抜粋は、三麻のルールの表（切り上げ
   * 満貫なし・ツモは合計つき）で出す
   */
  readonly tableFormat?: TableFormat;
}) {
  const t = useTranslations("scoreTable");
  // ルール設定は端末ローカル。hydration 中は既定値で描く（`ScoreTable` と同じ）
  const isClient = useIsClient();
  const deviceKiriageMangan =
    useRuleSettingsStore((s) => s.kiriageMangan) && isClient;
  const kiriageMangan = tableUsesKiriageMangan(
    tableFormat,
    deviceKiriageMangan,
  );
  const target = resolveScoreTableFocus(focus);
  const excerpt = scoreTableExcerpt(target);
  const scoreGrid = useMemo(
    () => buildScoreGrid(focus.role, focus.winType, { kiriageMangan }),
    [focus.role, focus.winType, kiriageMangan],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  return (
    <div ref={rootRef}>
      {excerpt?.viewMode === "normal" && (
        <NormalScoreTable
          scoreGrid={scoreGrid}
          activeTab={focus.role}
          winType={focus.winType}
          hiddenCells={NO_HIDDEN_CELLS}
          highlight={target.normalCell}
          onToggleCell={undefined}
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
          highlightKey={target.highScoreKey}
          onToggleCell={undefined}
          rowKeys={excerpt.highScoreKeys}
          frame="none"
          tableFormat={tableFormat}
        />
      )}
      {/* 行の値・矢印と同じ右側に置く */}
      <div className={`flex justify-end ${insetLink ? "px-4" : ""}`}>
        <ReferenceLinkButton
          icon={<TableIcon className="size-3.5 shrink-0" />}
          label={t("viewFullScoreTable")}
          hitArea="row"
          onClick={onOpenFull}
        />
      </div>
    </div>
  );
}
