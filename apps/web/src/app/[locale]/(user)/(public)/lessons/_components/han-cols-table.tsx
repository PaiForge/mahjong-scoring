import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import {
  DataTable,
  DataTableHeaderCell,
} from "@/app/[locale]/(user)/_components/data-table";

interface HanColsTableProps {
  /** 左上の見出しセル（行見出しが何か。「符＼翻」「和了」等） */
  readonly cornerLabel: string;
  /** 列に並べる翻 */
  readonly hanCols: readonly number[];
  /** 表の行（`<tr>`）。行見出しとセルの余白は `dense` にそろえる */
  readonly children: ReactNode;
}

/**
 * 翻を列に取る教本の点数表の枠とヘッダー
 * 翻列の点数表
 *
 * 早見表（`/reference/score-table`）から行を抜き出す表が共有する。読む向き
 * （翻を横に伸ばす）を早見表とそろえ、行の中身と見出しは章の表が持つ。翻を行に
 * 取る表は {@link import("./han-rows-table").HanRowsTable}。
 *
 * 翻が複数列並ぶため、セルの余白は狭い画面でだけ詰める（`dense`）。それでも
 * 収まらない幅では {@link DataTable} の枠の中で横スクロールする。
 */
export async function HanColsTable({
  cornerLabel,
  hanCols,
  children,
}: HanColsTableProps) {
  const t = await getTranslations("learnCurriculum.scoreTable");

  return (
    <DataTable
      tableClassName="text-center"
      header={
        <>
          <DataTableHeaderCell align="left" density="dense">
            {cornerLabel}
          </DataTableHeaderCell>
          {hanCols.map((han) => (
            <DataTableHeaderCell key={han} density="dense">
              {t("hanUnit", { value: han })}
            </DataTableHeaderCell>
          ))}
        </>
      }
    >
      {children}
    </DataTable>
  );
}
