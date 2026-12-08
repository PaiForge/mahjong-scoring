import Constants from "expo-constants";
import { Platform } from "react-native";
import type { MobileAppPlatform } from "@mahjong-scoring/features/app-version/mobile-api";

/**
 * このアプリの版（`app.json` の `version`。ストアに出す版）
 * アプリバージョン
 *
 * ビルド番号（EAS が上げる）ではなく、利用者がストアで見る版で比べる。
 * 読めなければ undefined（最低バージョンで止めない）。
 */
export const APP_VERSION: string | undefined = Constants.expoConfig?.version;

/**
 * iOS のビルド番号（バイナリの Info.plist の `CFBundleVersion`）
 * アプリビルド番号
 *
 * `appVersionSource: "remote"` で EAS がビルドごとに上げる番号で、`app.json` には
 * 無い。同じ版の TestFlight のビルドとストアのビルドを見分けるのに使う
 * （App Store Connect のビルドの番号と同じ）。`Constants.expoConfig` ではなく
 * ネイティブの値を読む — 埋め込まれた設定には EAS が上げた番号が載らない。
 * Android と web 版では undefined（Android の `versionCode` は expo-constants では
 * 非推奨で、扱うなら `expo-application` を足す）。
 */
export const APP_BUILD_NUMBER: string | undefined =
  Constants.platform?.ios?.buildNumber ?? undefined;

/**
 * このアプリの OS。画面確認用の web 版では undefined（最低バージョンを読まない）
 * アプリプラットフォーム
 */
export const APP_PLATFORM: MobileAppPlatform | undefined =
  Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : undefined;

/**
 * OS ごとのストアのアプリのページ
 *
 * iOS の ID は App Store Connect の数値の App ID（`eas.json` の `ascAppId`）。
 * この URL は 1.0 のバイナリにも焼き込まれ、後から直せないので、ストアが
 * 変えない形（ID・パッケージ名）だけで組む。
 */
const STORE_URLS: Readonly<Record<MobileAppPlatform, string>> = {
  ios: "https://apps.apple.com/app/id6820905974",
  android: "https://play.google.com/store/apps/details?id=help.mahjong.score",
};

/** このアプリのストアのページ。web 版では undefined */
export const STORE_URL: string | undefined =
  APP_PLATFORM === undefined ? undefined : STORE_URLS[APP_PLATFORM];
