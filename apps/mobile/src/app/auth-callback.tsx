import { useEffect } from "react";
import { useRouter } from "expo-router";

/**
 * Google のログインの戻り先（`mahjong-scoring://auth-callback`）の受け皿
 *
 * @description
 * 戻ってきた URL はアプリ内のブラウザがそのまま `signInWithGoogle` に渡し、そこで
 * `code` を交換する（`auth/google-sign-in.ts` の `OAUTH_REDIRECT_URL`）。この画面は
 * URL を読まない。
 *
 * それでもルートが要るのは Android のため。Android は同じ URL をディープリンクとしても
 * アプリに届け、expo-router がそこへ移る。ルートが無いと、ログインの画面の上に
 * 「ページが見つかりません」が出る。iOS はブラウザ（ASWebAuthenticationSession）が
 * URL を受け取って閉じるので、ここへは来ない。
 *
 * @flow 開く → すぐ元の画面へ戻る（この URL でアプリが起動したときはホームへ）
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
  return null;
}
