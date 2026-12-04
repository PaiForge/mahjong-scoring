import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { isAuthNetworkError } from "./auth-error-status";
import { isGoogleSignInOffered, parseOAuthRedirect } from "./oauth-providers";
import { supabase } from "./supabase-client";

/**
 * Google でのログインの結果
 *
 * - `signedIn` — ログインした（初めての Google アカウントなら、このときアカウントができる）
 * - `canceled` — 本人がブラウザを閉じた。何も伝えない
 * - `networkError` — 認証サーバーに届かなかった
 * - `failed` — それ以外の失敗（Google の画面で断った・戻り先が Supabase の許可リストに無い等）
 */
export type GoogleSignInResult =
  "signedIn" | "canceled" | "networkError" | "failed";

/**
 * この端末で Google のログインを出せるか
 * Googleログイン可否
 *
 * ビルドの変数 `EXPO_PUBLIC_OAUTH_PROVIDERS` に `google` があるビルドだけ
 * （`isGoogleSignInOffered`）。Supabase の接続先が無いビルドと画面確認用の web 版では
 * 出さない。
 */
export const GOOGLE_SIGN_IN_AVAILABLE: boolean =
  supabase !== undefined &&
  isGoogleSignInOffered({
    setting: process.env.EXPO_PUBLIC_OAUTH_PROVIDERS,
    platform: Platform.OS,
  });

/**
 * Google のログインの後に Supabase がブラウザを戻す先
 * OAuthの戻り先
 *
 * ビルドでは `mahjong-scoring://auth-callback`（スキームは `app.json` の `scheme`）。
 * Supabase は許可リスト（Authentication > URL Configuration > Redirect URLs。ローカルは
 * `apps/web/supabase/config.toml` の `additional_redirect_urls`）にある URL にしか
 * 戻さないので、この URL をそのまま載せておく。無いと Supabase は web のサイトへ戻し、
 * アプリのブラウザは閉じない。
 */
export const OAUTH_REDIRECT_URL = Linking.createURL("auth-callback");

/**
 * Google でログイン（初めてなら登録）する
 * Googleログイン
 *
 * Supabase の OAuth のページをアプリ内のブラウザ（iOS は ASWebAuthenticationSession、
 * Android は Custom Tabs）で開き、PKCE で受け取る。Supabase は 1 度きりの `code` を
 * 付けて {@link OAUTH_REDIRECT_URL} へ戻し、それをここでセッションに交換する。
 *
 * @design Google のネイティブの SDK ではなく、ブラウザ経由の OAuth にする
 *
 * アプリは Google のクライアント ID を持たない。使うのは Supabase に web 用として
 * 設定済みの Google プロバイダそのものなので、web で Google を使ってきた人は同じ
 * アカウントに入る。
 *
 * 以前はネイティブの SDK（`@react-native-google-signin/google-signin`）で ID トークンを
 * 取って `signInWithIdToken` に渡していた。その形は、端末の種類ごとのクライアント ID を
 * ビルドに入れ、iOS の URL スキームを Info.plist に足し、Supabase 側で iOS の
 * クライアント ID を並べたうえ nonce の照合を切る（SDK の無料版は自分の nonce を
 * 渡せない）必要があった。設定が 1 つ欠けるとボタンが出ないか押して失敗し、ストアの
 * ビルドでしか確かめられない。ブラウザ経由はアカウントの選択がシートではなくブラウザに
 * なる代わりに、端末側の設定がビルドの変数 1 つと戻り先 1 つで済み、nonce の照合を
 * 切らずに済む。
 *
 * アカウントの選択を毎回出す（`prompt=select_account`）。ブラウザには Google の
 * ログイン状態が残るので、出さないと 2 回目からは前と同じアカウントでそのまま入り、
 * 別のアカウントに切り替えられない。
 *
 * 求めるのは Supabase の既定の範囲（メールアドレスと基本のプロフィール）だけ。
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (!supabase || !GOOGLE_SIGN_IN_AVAILABLE) return "failed";

  // 例外を外へ出さない。出すと、押した画面のボタンが「ログイン中…」のまま戻らない
  try {
    // ブラウザで開く URL を組むだけで、通信はしない（PKCE の検証用の値を保存する）
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: OAUTH_REDIRECT_URL,
        skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data.url) return "failed";

    const result = await WebBrowser.openAuthSessionAsync(
      data.url,
      OAUTH_REDIRECT_URL,
    );
    if (result.type !== "success")
      return result.type === "cancel" || result.type === "dismiss"
        ? "canceled"
        : "failed";

    const redirect = parseOAuthRedirect(result.url);
    if (redirect.kind === "error") return "failed";

    const { data: exchanged, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(redirect.code);
    if (exchangeError || !exchanged.user)
      return isAuthNetworkError(exchangeError?.status)
        ? "networkError"
        : "failed";
    return "signedIn";
  } catch {
    return "failed";
  }
}
