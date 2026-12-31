import type { ReactNode } from "react";
import type { ColorValue } from "react-native";
import { SymbolView, type SymbolViewProps } from "expo-symbols";

import { useColors } from "../../lib/use-theme";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";

/** アプリが使う記号の名前（OS の記号の名前に依らない呼び名） */
export type SymbolName =
  | "chevronRight"
  | "chevronLeft"
  | "close"
  | "help"
  | "person"
  | "chart"
  | "trophy"
  | "star"
  | "bell"
  | "settings"
  | "language"
  | "search"
  | "home"
  | "dojo"
  | "practice"
  | "lessons"
  | "scoreTable"
  | "tune"
  | "share"
  | "lock";

/**
 * 呼び名と OS の記号の対応表（iOS は SF Symbols、Android は Material Symbols）
 *
 * タブの 5 つ（home〜scoreTable）は `app/(tabs)/_layout.tsx` のタブのアイコンと
 * 同じ記号にする（タブは選択中に塗りの記号へ替えるので、そちらは自分で持つ）。
 *
 * `tune`（調整。横向きのスライダー）は練習の解答中に「回答する項目」を切り替える
 * ヘッダーのボタン。歯車（`settings`）はアプリの設定（マイページ）の記号で、押すと
 * 設定画面へ移ると読めるので使わない。見た目は無彩色のまま（`HeaderButton` の色）で、
 * 緑にしない（緑は「押して始める面」と「?」の記号に取ってある）。
 *
 * `share`（共有）は OS ごとに形が違う（iOS は箱から出る上向きの矢印、Android は
 * 3 点を結ぶ枝）。利用者が見慣れた自分の OS の形を出す。
 */
const SYMBOLS: Readonly<Record<SymbolName, SymbolViewProps["name"]>> = {
  chevronRight: { ios: "chevron.right", android: "chevron_right" },
  chevronLeft: { ios: "chevron.left", android: "chevron_left" },
  close: { ios: "xmark", android: "close" },
  help: { ios: "questionmark", android: "question_mark" },
  person: { ios: "person", android: "person" },
  chart: { ios: "chart.bar", android: "bar_chart" },
  trophy: { ios: "trophy", android: "trophy" },
  star: { ios: "star", android: "star" },
  bell: { ios: "bell", android: "notifications" },
  settings: { ios: "gearshape", android: "settings" },
  language: { ios: "globe", android: "language" },
  search: { ios: "magnifyingglass", android: "search" },
  home: { ios: "house", android: "home" },
  dojo: { ios: "figure.martial.arts", android: "sports_martial_arts" },
  practice: { ios: "dumbbell", android: "fitness_center" },
  lessons: { ios: "book", android: "menu_book" },
  scoreTable: { ios: "tablecells", android: "table_chart" },
  tune: { ios: "slider.horizontal.3", android: "tune" },
  share: { ios: "square.and.arrow.up", android: "share" },
  lock: { ios: "lock", android: "lock" },
};

/**
 * OS の記号で描くアイコン
 *
 * タブ・ヘッダー・行のアイコンは OS の記号（`expo-symbols`）で描く。iOS は
 * SF Symbols（文字の太さと揃い、Dynamic Type や Liquid Glass のヘッダーの中でも
 * OS のボタンと同じ見た目になる）、Android は Material Symbols のフォント。
 * 盤面・ボタンの中のアイコンは対象外で、これまでどおり SVG（`icons.tsx`）で描く —
 * 盤面の絵柄は OS の記号に無く、ボタンの中は web と同じ形を保つため。
 *
 * 記号を描けないとき（Android でフォントの記号名が無い等）は `fallback` を描く。
 * 呼び出し側は従来の SVG を渡しておけば、OS の記号が無い環境でも形が消えない。
 *
 * 記号は飾りとして読み上げの木から外す。読み上げは押す部品（ボタン・行）の名前で
 * 行い、アイコンだけのボタンは自分で `accessibilityLabel` を持つ（`HeaderButton`・
 * シートの閉じる）。iOS では `accessible={false}` だけでは足りない — SF Symbol を
 * 載せた `UIImageView` は記号の名前（`tablecells` なら「表」）を自動の読み上げ名に
 * 持ち、名前の無い `Pressable` は子の名前をつないで自分の名前にする（RN の
 * `RCTRecursiveAccessibilityLabel`）。このため「点数表を確認」が「表, 点数表を確認」に
 * なっていた。つなぐ処理が飛ばすのは `accessibilityElementsHidden` の子だけなので、
 * それを立てる。Android は `importantForAccessibility="no-hide-descendants"` で外す。
 */
export function SymbolIcon({
  name,
  size = 24,
  color,
  fallback,
}: {
  readonly name: SymbolName;
  readonly size?: number;
  readonly color?: ColorValue;
  readonly fallback?: ReactNode;
}): ReactNode {
  const colors = useColors();
  return (
    <SymbolView
      name={SYMBOLS[name]}
      size={size}
      tintColor={color ?? colors.surface700}
      fallback={fallback}
      // 記号は飾り。読み上げは押す部品（ボタン・行）の名前で行う（理由は上の TSDoc）
      accessible={false}
      {...hiddenFromAccessibility()}
    />
  );
}
