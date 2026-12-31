import { useTranslations } from "use-intl";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { HeaderControl } from "../components/header-action";
import { ToggleGroup } from "../components/toggle-group";
import { useTableMode, useTableModeStore } from "../hooks/use-table-mode";

/** 描くたびに同じ要素を渡し、ヘッダーを描き直させない */
const TOGGLE = <TableModeToggle />;

/**
 * ホームのヘッダー右に置く、対局の形式（四麻 / 三麻）の切り替え
 * 対局の形式スイッチ
 *
 * ホームの `titleAction` の中で、ログイン中だけ使う（切り替えは会員だけの機能）。
 * 設定画面には置かない。ほかのタブでは三麻のあいだだけ「三麻」の札
 * （`TableModeBadge`）が出て、そこからも切り替えられる。
 */
export function TableModeSwitch() {
  return <HeaderControl element={TOGGLE} />;
}

/** 切り替えの本体。ナビゲーターが描くので、画面の中の Context に頼らずストアを読む */
function TableModeToggle() {
  const t = useTranslations("common");
  const { tableFormat } = useTableMode();
  const setTableFormat = useTableModeStore((s) => s.setTableFormat);
  const { formatOptions } = useTableFormatOptions();
  const options = formatOptions.map(({ value, label, shortLabel }) => ({
    value,
    label: shortLabel,
    accessibilityLabel: label,
  }));
  return (
    <ToggleGroup
      groups={[options]}
      selected={tableFormat}
      onSelect={setTableFormat}
      accessibilityLabel={t("tableFormat.title")}
      fixedTextSize
      testID="table-mode"
    />
  );
}
