import { useLayoutEffect } from "react";
import { Appearance } from "react-native";

import {
  type AppearancePreference,
  useAppearanceSettingsStore,
} from "../hooks/use-appearance-settings-store";

/**
 * 外観の設定を `Appearance.setColorScheme()` に渡す値へ読み替える
 *
 * `system` は上書きを外す `unspecified`（OS の設定に戻る）。`null` は RN で
 * 非推奨になったので渡さない。
 */
export function toColorSchemeOverride(
  preference: AppearancePreference,
): "light" | "dark" | "unspecified" {
  return preference === "system" ? "unspecified" : preference;
}

/**
 * 外観の設定をアプリ全体へ効かせる（ルートレイアウトで 1 回だけ呼ぶ）
 * 外観設定の適用
 *
 * `Appearance.setColorScheme()` はネイティブの窓ごと外観を上書きする（iOS は
 * `overrideUserInterfaceStyle`、Android は `AppCompatDelegate` の夜間モード）。
 * そのため OS が描くヘッダー・タブバー・シート・アラート・ステータスバーも揃って
 * 切り替わり、`useColorScheme()` も上書き後の値を返すので、色を引く側
 * （`useTheme()` 以下）は何も変えずに済む。
 *
 * 保存値の読み込みは非同期なので、ダークを選んだ人が OS はライトのとき、起動直後の
 * ごく短い間だけ OS の外観で描かれうる。スプラッシュが出ている間に読み終わる長さ
 * なので、読み終わりを待って描画を止めることはしない。
 *
 * 設定画面はログイン中だけ開けるが、選んだ値はログアウト後も端末に残って効く
 * （web の localStorage と同じ）。
 */
export function useAppearancePreferenceSync(): void {
  const preference = useAppearanceSettingsStore((s) => s.appearance);
  // 描画の直後・画面に出る前に替え、一瞬前の外観が見えないようにする
  useLayoutEffect(() => {
    Appearance.setColorScheme(toColorSchemeOverride(preference));
  }, [preference]);
}
