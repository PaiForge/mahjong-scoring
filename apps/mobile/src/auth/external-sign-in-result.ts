/**
 * Apple・Google でのログインの結果
 * 外部ログイン結果
 *
 * - `signedIn` — ログインした（初めての Apple ID・Google アカウントなら、このとき
 *   アカウントができる）
 * - `canceled` — 本人が Apple のシート・ブラウザを閉じた。何も伝えない
 * - `networkError` — 認証サーバーに届かなかった
 * - `failed` — それ以外の失敗（Google の画面で断った・戻り先が Supabase の
 *   許可リストに無い等）
 */
export type ExternalSignInResult =
  "signedIn" | "canceled" | "networkError" | "failed";
