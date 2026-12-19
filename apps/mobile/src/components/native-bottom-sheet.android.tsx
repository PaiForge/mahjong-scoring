import type { BottomSheetProps } from "@expo/ui";
import {
  Column,
  Host,
  ModalBottomSheet,
  type ModalBottomSheetRef,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxHeight,
  padding,
  type ModifierConfig,
} from "@expo/ui/jetpack-compose/modifiers";
import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";

/** `BottomSheet`（`bottom-sheet.tsx`）が渡す props だけ */
type NativeBottomSheetProps = Pick<
  BottomSheetProps,
  | "isPresented"
  | "onDismiss"
  | "snapPoints"
  | "contentPadding"
  | "containerColor"
  | "modifiers"
  | "children"
>;

/** 中身の 4 辺の余白。数値は 4 辺とも同じ値、省いた辺は 0 */
function resolvePadding(contentPadding: BottomSheetProps["contentPadding"]) {
  if (typeof contentPadding === "number") {
    return {
      top: contentPadding,
      bottom: contentPadding,
      left: contentPadding,
      right: contentPadding,
    };
  }
  return {
    top: contentPadding?.top ?? 0,
    bottom: contentPadding?.bottom ?? 0,
    left: contentPadding?.left ?? 0,
    right: contentPadding?.right ?? 0,
  };
}

/**
 * OS 標準のシート（Android）。Material 3 の `ModalBottomSheet` を直接使い、
 * 半開きを常に飛ばす
 *
 * Material 3 の `ModalBottomSheet` は `skipPartiallyExpanded` が false だと、
 * 画面の半分より高い中身を半分の高さで開く（中身なりのシートが途中で切れて出る）。
 * `@expo/ui` 58 の共通の `BottomSheet` は `snapPoints` を省くとそうなり、
 * 半開きを飛ばすには `"full"` 等を渡すしかないが、それには `fillMaxHeight` が
 * 付いて中身なりの高さにならない。「半開きを飛ばし、高さは中身なり」を
 * 指定する口が無いので、組み立てをここへ写して `skipPartiallyExpanded` を
 * 常に立てる。`snapPoints` に `"full"` があるとき（高さ固定のシート）は
 * 今までどおり `fillMaxHeight` を付ける。
 *
 * 組み立ては `@expo/ui` の共通の `BottomSheet` の Android 版と同じ:
 * 閉じるときは `hide()` の動きを待ってから外し、`Host` の中に
 * `ModalBottomSheet`、その中に `Column` を置く。取っ手・戻るボタンと幕の
 * タップで閉じる振る舞いは `ModalBottomSheet` の既定（共通の部品の既定と同じ）。
 *
 * ライブラリは「すでに `Host` の中にいるか」を見て自分の `Host` を省くが、
 * その判定は公開されていないので使わない。このアプリのシートは中身を必ず
 * `RNHostView` で包むので、シートが別の `Host` の直下に来ることは無く、
 * 常に自分の `Host` を持ってよい。
 *
 * iOS・web は `native-bottom-sheet.tsx`（`@expo/ui` の `BottomSheet`）を読む。
 * `@expo/ui/jetpack-compose` は読み込み時にネイティブの view を引くので、
 * `Platform.OS` の分岐ではなくファイルで分けて iOS のバンドルに入れない。
 * pnpm patch でライブラリを書き換える案は、SDK を上げるたびに当て直しが要るので
 * 採らなかった。
 *
 * `modifiers` は型では受けるが使わない（呼び出し側は Android では `undefined`
 * を渡す。iOS の `presentationSizing` 用）。
 */
export function NativeBottomSheet({
  isPresented,
  onDismiss,
  snapPoints,
  contentPadding,
  containerColor,
  children,
}: NativeBottomSheetProps) {
  const sheetRef = useRef<ModalBottomSheetRef>(null);
  const [mount, setMount] = useState(isPresented);

  // 開くときはすぐ載せる（描画中に state を合わせる。effect で載せると 1 回
  // 余計に描画する）
  if (isPresented && !mount) {
    setMount(true);
  }

  useEffect(() => {
    if (isPresented) return;
    // 閉じる動きを終えてから外す（すぐ外すとシートが動かずに消える）。
    // 閉じる途中で開き直したら、外さずにそのまま開いておく
    let cancelled = false;
    void sheetRef.current?.hide().then(() => {
      if (!cancelled) setMount(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isPresented]);

  if (!mount) {
    return null;
  }

  const { top, bottom, left, right } = resolvePadding(contentPadding);
  const contentModifiers: ModifierConfig[] = [
    padding(left, top, right, bottom),
  ];
  // 中身なりの高さで止まらず、全画面を埋める
  if (snapPoints?.includes("full") === true) {
    contentModifiers.push(fillMaxHeight());
  }

  return (
    // 親を埋める（大きさ 0 の Host は removeClippedSubviews で外される）
    <Host style={StyleSheet.absoluteFill} pointerEvents="none">
      <ModalBottomSheet
        ref={sheetRef}
        onDismissRequest={onDismiss}
        skipPartiallyExpanded
        containerColor={containerColor}
      >
        <Column modifiers={contentModifiers}>{children}</Column>
      </ModalBottomSheet>
    </Host>
  );
}
