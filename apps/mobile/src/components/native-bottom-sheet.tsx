/**
 * OS 標準のシート（iOS・web）
 *
 * iOS・web は `@expo/ui` の共通の `BottomSheet`（iOS は SwiftUI の `.sheet`）を
 * そのまま使う。Android だけ `native-bottom-sheet.android.tsx` に別の実装を持つ:
 * 共通の部品は Material 3 の `ModalBottomSheet` の `skipPartiallyExpanded` を
 * `snapPoints` から決め、「半開きを飛ばすが高さは中身なり（`fillMaxHeight` を
 * 付けない）」を指定できないため。
 *
 * `Platform.OS` の分岐で 1 つのファイルに書かないのは、`@expo/ui/jetpack-compose`
 * が読み込み時にネイティブの view を引くから。ファイルで分けて iOS のバンドルに
 * 入れない。ライブラリを pnpm patch で書き換える案は、SDK を上げるたびに
 * 当て直しが要るので採らなかった。
 *
 * TypeScript はこのファイルで型を解決する。Android 側の props はこの props
 * （`BottomSheetProps` 全体）の一部なので、呼び出し側は同じ props で両方に渡せる。
 */
export { BottomSheet as NativeBottomSheet } from "@expo/ui";
