import { AppState } from "react-native";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { DEV_HOST_URI } from "../lib/app-dev-host";

import { sessionStorage } from "./session-storage";
import { resolveSupabaseConfig } from "./supabase-config";

const config = resolveSupabaseConfig({
  envUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  envKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  isDev: __DEV__,
  hostUri: DEV_HOST_URI,
});

/**
 * アプリの Supabase クライアント（認証だけに使う）
 * Supabaseクライアント
 *
 * 接続先が決まらない（ストアのビルドで環境変数が無い）ときは undefined で、
 * アプリはログインを出さずにゲストとして動く。
 *
 * DB は直接読み書きしない。記録・採点・退会は web のアプリ向け API
 * （`/api/mobile/v1/*`）を、このクライアントのアクセストークンで呼ぶ
 * （`account-api.ts`）。
 *
 * 1 つのクライアントをアプリ全体で共有する。トークンの更新はこのクライアント
 * だけが行い、各 API が個別に更新しない（同時に更新すると、回転済みの
 * リフレッシュトークンで片方が失敗してログアウトする）。
 */
export const supabase: SupabaseClient | undefined = config
  ? createClient(config.url, config.publishableKey, {
      auth: {
        storage: sessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        // URL からセッションを読むのはブラウザの仕組みで、アプリには無い。Google の
        // ログインの戻りは `google-sign-in.ts` が自分で読む
        detectSessionInUrl: false,
        // Google のログインはアプリのスキームへ戻ってくる。そこで読み取れるのは PKCE の
        // 1 度きりの `code` だけで、トークンを URL に載せて返す既定の方式（implicit）は
        // 使わない。交換に要る検証用の値（code verifier）は、交換が済むまでセッションと
        // 同じ保存先に置かれる。パスワードと Apple の ID トークンでのログインには影響しない
        flowType: "pkce",
      },
    })
  : undefined;

// トークンの自動更新はアプリが前面にあるときだけ回す。背景ではタイマーが
// 止まり、戻ったときにまとめて更新される（supabase-js の React Native の定石）。
// モジュールの読み込みで 1 度だけ登録する。
if (supabase) {
  const client = supabase;
  if (AppState.currentState === "active") client.auth.startAutoRefresh();
  AppState.addEventListener("change", (state) => {
    if (state === "active") client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
}
