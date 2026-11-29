import { Platform } from "react-native";
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";

import { isAuthNetworkError } from "./auth-error-status";
import { resolveGoogleSignInConfig } from "./google-sign-in-config";
import { supabase } from "./supabase-client";

/**
 * Google でのログインの結果
 *
 * - `signedIn` — ログインした（初めての Google アカウントなら、このときアカウントができる）
 * - `canceled` — 本人が Google の画面を閉じた。何も伝えない
 * - `networkError` — 認証サーバーに届かなかった
 * - `failed` — それ以外の失敗（Android で Google Play 開発者サービスが無い端末を含む）
 */
export type GoogleSignInResult =
  "signedIn" | "canceled" | "networkError" | "failed";

/**
 * このビルドと端末で使う Google のクライアント ID
 *
 * EAS の環境変数（`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`・`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`）から
 * 決める。iOS の URL スキームは `app.config.ts` が同じ変数から Info.plist に足す。
 */
const config = resolveGoogleSignInConfig({
  platform: Platform.OS,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

/**
 * この端末で Google のネイティブのログインを出せるか
 * Googleログイン可否
 *
 * クライアント ID が無いビルド・Supabase の接続先が無いビルド・画面確認用の web 版では
 * 出さない。
 */
export const GOOGLE_SIGN_IN_AVAILABLE: boolean =
  config !== undefined && supabase !== undefined;

let configured = false;

/**
 * Google のネイティブのログインでログイン（初めてなら登録）する
 * Googleログイン
 *
 * Google の ID トークンを Supabase に渡してセッションを作る（`signInWithIdToken`。
 * web の「Google でログイン」と同じ Supabase の Google プロバイダなので、web で Google を
 * 使ってきた人は同じアカウントに入る）。
 *
 * nonce は渡さない。この部品の無料版は nonce を指定できず、iOS の Google の SDK は
 * 自分で作った nonce を ID トークンに入れるため、Supabase の Google プロバイダは
 * nonce の照合を切っておく（`skip_nonce_check`。設定は `apps/mobile/README.md`
 * 「Google でログイン」）。ID トークンの署名・発行先（`aud` がこちらのクライアント ID か）・
 * 期限の検証は Supabase が行う。
 *
 * ID トークンを得たら Google 側のログイン状態はすぐ捨てる（`signOut`）。アプリが Google の
 * API を呼ぶことは無く、残すと次に押したとき（Android）アカウントの選択を出さずに同じ
 * アカウントで入ってしまい、別のアカウントに切り替えられない。
 *
 * 求めるのは既定の範囲（メールアドレスと基本のプロフィール）だけ。
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (!supabase || !config) return "failed";
  if (!configured) {
    GoogleSignin.configure({
      webClientId: config.webClientId,
      iosClientId: config.iosClientId,
    });
    configured = true;
  }

  let idToken: string | null;
  try {
    if (Platform.OS === "android")
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return "canceled";
    idToken = response.data.idToken;
  } catch (error) {
    return isErrorWithCode(error) &&
      error.code === statusCodes.SIGN_IN_CANCELLED
      ? "canceled"
      : "failed";
  } finally {
    void GoogleSignin.signOut().catch(() => undefined);
  }
  if (!idToken) return "failed";

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: idToken,
  });
  if (error || !data.user)
    return isAuthNetworkError(error?.status) ? "networkError" : "failed";
  return "signedIn";
}
