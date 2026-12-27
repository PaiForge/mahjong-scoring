---
name: expo-sdk-upgrade
description: アプリ（apps/mobile）の Expo SDK・React Native・react-native-screens・React・TypeScript の版を上げるとき、または iOS / Android の新しい版に合わせるときに見直す箇所（意図して Expo の推奨と違う版、react-native-screens と expo-router の patch・buildFromSource、NativeTabs の unstable な props、トーストが避けるタブバーの高さ）。「Expo SDK を上げて」「expo install --fix を回して」「アプリの依存を更新して」「iOS 27 に合わせて」等で使う。
---

# Expo SDK を上げるとき

パスは `apps/mobile/` からの相対（`patches/` とルートの `package.json` はリポジトリのルート）。

上げたあとの見た目と動きは、スキル `mobile-verification` の手順で iOS シミュレーターの Release ビルドと
Maestro で確かめる（型と web のテストは、ネイティブでだけ壊れるものを通してしまう）。

## 意図して Expo の推奨と違う版（`package.json` の `expo.install.exclude`）

`npx expo install --fix` で推奨の版へ戻さない。

- `react` / `react-dom` — ワークスペース全体と同じ版にそろえる。packages/features も devDependency で
  React を持ち、版が違うと pnpm が別の実体を置き、Metro が共有コードの React を別に解決して
  React が 2 つバンドルに入る（フックが落ちる）。RN のレンダラーは React の版を厳密には検査しないが、
  React Native は peer に React の最低版を求める。SDK を上げて unmet peer が出たら、web・features の
  React も一緒に上げる
- `typescript` — 他のパッケージと同じ TS7。`expo start` から iOS / Android / web のバンドルまで通る
  （以前の SDK では Expo の CLI が TS7 で Metro まで届かず、5 系に固定していた。SDK を上げて
  バンドルが落ちたらまずここを疑う）

## react-native-screens の patch

全画面のモーダル（`(session)` の `fullScreenModal`）では UIKit が入れ物に `accessibilityViewIsModal` を
付け、同じ window の直下に出る `BottomSheet`（SwiftUI の sheet）とトースト（`WindowOverlay`）が
VoiceOver と Maestro の木から外れる（見えて押せるのに読めない）。リポジトリのルートの `patches/react-native-screens@<版>.patch`
（ルートの `package.json` の `pnpm.patchedDependencies`）で、`fullScreenModal` の提示が終わったあとに
外している（下の画面が window から外れる全画面だけ。`transparentModal` は下が透けて残るので外さない）。

- SDK・react-native-screens を上げたら、patch がまだ要るか見直す。版が変わると pnpm が patch を
  当てられずに止まる
- SDK 58 は precompiled modules が既定で、配布元の URL があると RNScreens をビルド済みの
  xcframework で入れ、patch を当てたソースを使わない。そのため `package.json` の
  `expo.autolinking.ios.buildFromSource` に `RNScreens` を載せて常にソースからビルドさせている。
  patch が要らなくなったら、この指定も外せる

## expo-router の patch

expo-router は、ルーターの操作でタブを切り替えると移った先の画面の params に「アニメーション無し」の
内部の印を付け、遷移が終わると `useScreens.js` の `transitionEnd` のリスナーで外す。このリスナーは
最初に登録した render の `route` を閉じ込めていて、印を外すときに古い params で丸ごと置き換える。
そのため、裏に残ったタブへクエリ無しで移ると前のクエリが戻る（`?rank=kyu-3` で開いたレッスンの
目次が、昇級後に級の詳細の「目次へ」で 3 級に絞られたまま出た）。`patches/expo-router@<版>.patch`
で、印を外す params を今のナビゲーションの状態から読むようにしている。

- SDK・expo-router を上げたら、`build/useScreens.js` の同じ箇所が今の params を読むように直って
  いるかを見て、直っていれば patch と `pnpm.patchedDependencies` の項目を外す。確かめるフローは
  `.maestro/lessons-toc-link-after-rank-filter.yaml`（patch を外して落ちれば、まだ要る）

## NativeTabs

下部タブ（`src/app/(tabs)/_layout.tsx` の `NativeTabs`）は expo-router で unstable の API。SDK を上げる
たびに、このファイルの props が新しい版でも同じ意味かを見直す。

## OS の版を上げたとき

- トーストはタブの入口で浮いたタブバーの上に出す。タブバーの高さは JS から読めないので
  `src/components/toast.tsx` の定数で持っている。OS を上げてタブバーの形が変わったら測り直す
- Static Hermes に無い組み込み（`toSorted`・`Object.groupBy` 等）は `packages/lint-config/index.js` が弾く。
  SDK を上げて使えるようになったかは、実機の Release ビルドで確かめてから規則を外す
