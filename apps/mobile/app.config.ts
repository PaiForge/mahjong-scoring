import type { ConfigContext, ExpoConfig } from "expo/config";

import { toGoogleIosUrlScheme } from "./src/auth/google-sign-in-config.ts";

/**
 * アプリの設定（`app.json` に、ビルドの環境変数で決まる部分を足す）
 *
 * 設定の本体は `app.json` に置く（版の番号を読むスクリプト・EAS が読む）。ここで足すのは
 * 環境変数で決まるものだけ:
 *
 * - Google でログインのプラグイン — `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` があるときだけ足し、
 *   iOS の URL スキーム（ログインの結果をアプリへ返す先）を Info.plist に書かせる。
 *   無いビルドは Google のボタンを出さない（`src/auth/google-sign-in.ts`）ので、スキームも
 *   要らない。ボタンを出す条件とスキームを足す条件は同じ関数（`google-sign-in-config.ts`）で
 *   揃える — スキームの無いまま iOS で Google の SDK を呼ぶとアプリが落ちる
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleIosUrlScheme = toGoogleIosUrlScheme(
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  );
  const googleSignInPlugins: NonNullable<ExpoConfig["plugins"]> =
    googleIosUrlScheme === undefined
      ? []
      : [
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: googleIosUrlScheme },
          ],
        ];
  return {
    ...config,
    name: config.name ?? "",
    slug: config.slug ?? "",
    plugins: [...(config.plugins ?? []), ...googleSignInPlugins],
  };
};
