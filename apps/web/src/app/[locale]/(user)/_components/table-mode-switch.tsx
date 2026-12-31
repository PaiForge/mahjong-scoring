"use client";

import { useTranslations } from "next-intl";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { useTableMode, useTableModeStore } from "@/app/_hooks/use-table-mode";

import { ToggleGroup } from "./toggle-group";

/**
 * アプリ全体の対局の形式（四麻 / 三麻）の切り替え
 * 対局の形式スイッチ
 *
 * ログイン後のホームの見出しの右にだけ置く。頻繁に変えるものではないので、全画面に
 * 出るヘッダーには置かず、ヘッダーは今が三麻であることの表示（`HeaderBrand`）だけを
 * 持つ。設定ページにも置かない（今のモードを変える場所を 1 つにする）。
 */
export function TableModeSwitch() {
  const t = useTranslations("common");
  const { tableFormat } = useTableMode();
  const setTableFormat = useTableModeStore((s) => s.setTableFormat);
  const { formatOptions } = useTableFormatOptions();

  return (
    <div role="group" aria-label={t("tableFormat.title")}>
      <ToggleGroup
        options={formatOptions}
        selected={tableFormat}
        onChange={setTableFormat}
      />
    </div>
  );
}
