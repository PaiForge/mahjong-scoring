import { StyleSheet } from "react-native";

import { type Palette, byScheme } from "./theme";
import { themed } from "./use-theme";

function createTableHighlight(colors: Palette) {
  return StyleSheet.create({
    /** ハイライトされたセル・行の塗り（`bg-brand-subtle`） */
    cell: {
      backgroundColor: colors.brandSubtle,
    },
    /** ハイライトされた行見出し・列見出しの塗り */
    header: {
      backgroundColor: colors.brandSubtle,
    },
    /** ハイライトされた行見出し・列見出しの文字色（`text-brand-subtle-foreground`） */
    headerText: {
      color: colors.brandSubtleForeground,
    },
    /**
     * 注目している当のセル。行・列のハイライトと交わる 1 マスなので、枠線を
     * 足して交点だと分かるようにする（`ring-2 ring-inset ring-action`）
     */
    focus: {
      backgroundColor: colors.brandSubtle,
      borderWidth: 2,
      borderColor: colors.action,
    },
  });
}

/**
 * 表のハイライト配色（web の `_lib/table-highlight`）
 * 表ハイライト配色
 *
 * 「いま参照している場所」を表の中で指すための塗り。色は役割の色の淡緑
 * （`brandSubtle`）と、注目セルの枠に主操作の緑（`action`）。琥珀だった頃は
 * 結果画面の緑・墨の中で浮いて警告のように読めたため緑へ寄せ、琥珀は表の外の
 * 「ここに注目」（コラムの囲み等）に残した（経緯は web の同名ファイル）。
 * 濃さは最も薄い段に取り、強く指したいときは濃さではなく枠線
 * （`focus`）を足す。
 */
export const useTableHighlight = themed(createTableHighlight);

/**
 * 表のハイライト配色（ライト）
 *
 * @deprecated 外観に追従しない。{@link useTableHighlight} を使う。移行が済んだら消す
 */
export const tableHighlight = byScheme(createTableHighlight)("light");
