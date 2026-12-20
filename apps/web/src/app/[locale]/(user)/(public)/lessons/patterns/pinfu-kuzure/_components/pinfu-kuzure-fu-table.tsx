import { getTranslations } from "next-intl/server";

import {
  DataTable,
  DataTableHeaderCell,
} from "@/app/[locale]/(user)/_components/data-table";
import { pinfuKuzureFuRows } from "@mahjong-scoring/features/tehai-patterns/pinfu-kuzure";

/**
 * 平和にならない順子手の、雀頭と待ちの組み合わせごとの符の表
 * 平和にならない順子手の符の表
 *
 * 行は features の `pinfuKuzureFuRows()`（平和の 1 通りを除く全組み合わせ）。
 * ツモ・ロンの欄は切り上げ前の合計と切り上げた後の符を「24符 → 30符」と並べ、
 * どの行も同じ 30 符・40 符に着くことを縦に読めるようにする。
 */
export async function PinfuKuzureFuTable() {
  const t = await getTranslations("tehaiPatternGuides");
  const fuCell = (total: number, fu: number) =>
    t("common.fuRounded", { total, fu });

  return (
    <DataTable
      tableClassName="text-left"
      header={
        <>
          <DataTableHeaderCell align="left" density="dense">
            {t("pages.pinfu-kuzure.colJantou")}
          </DataTableHeaderCell>
          <DataTableHeaderCell align="left" density="dense">
            {t("pages.pinfu-kuzure.colMachi")}
          </DataTableHeaderCell>
          <DataTableHeaderCell align="right" density="dense">
            {t("pages.pinfu-kuzure.colTsumo")}
          </DataTableHeaderCell>
          <DataTableHeaderCell align="right" density="dense">
            {t("pages.pinfu-kuzure.colRon")}
          </DataTableHeaderCell>
        </>
      }
    >
      {pinfuKuzureFuRows().map((row) => (
        <tr key={`${row.jantou}-${row.machi}`} className="bg-card">
          <td className="px-2 py-3 text-surface-700 sm:px-4">
            {/* 例: tehaiPatternGuides.pages.pinfu-kuzure.jantou.yakuhai */}
            {t(`pages.pinfu-kuzure.jantou.${row.jantou}`)}
          </td>
          <td className="px-2 py-3 text-surface-700 sm:px-4">
            {/* 例: tehaiPatternGuides.pages.pinfu-kuzure.machi.other */}
            {t(`pages.pinfu-kuzure.machi.${row.machi}`)}
          </td>
          <td className="px-2 py-3 text-right font-semibold whitespace-nowrap text-foreground sm:px-4">
            {fuCell(row.tsumoTotal, row.tsumoFu)}
          </td>
          <td className="px-2 py-3 text-right font-semibold whitespace-nowrap text-foreground sm:px-4">
            {fuCell(row.ronTotal, row.ronFu)}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
