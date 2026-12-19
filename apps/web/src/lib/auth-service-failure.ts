import { isAuthRetryableFetchError } from "@supabase/supabase-js";

import { logExternalError } from "./log-error";

/**
 * 認証サーバーが答えられなかった（トークンの正否が分からない）失敗か
 * 認証サーバー障害判定
 *
 * `getUser()` が user を返さなかったときの `error` を分ける。届かない
 * （`AuthRetryableFetchError`・status 0）・回数制限（429）・サーバーの障害
 * （5xx）は、トークンが無効だという答えではない。これを「未ログイン」に
 * 読み替えると、アプリは有効なログインを捨て、web の結果送信は記録を
 * 黙って捨てる。それ以外（不正な JWT の 403・ログアウト済みの
 * `AuthSessionMissingError`・削除済み）は認証サーバーが「無効」と答えたもの
 * （2026-10 にローカルで実測）。
 *
 * アプリ向け API の Bearer 検証（`lib/mobile-api/auth.ts`）と web の
 * cookie の検証（`lib/auth.ts` の `getUser()` と `getClaims()`、`proxy.ts`）が
 * 同じ基準で分ける。`getClaims()` では、期限切れのトークンのリフレッシュに
 * 失敗したとき（`AuthRetryableFetchError`）と、署名の検証に使う公開鍵
 * （JWKS）を取れなかったときがここに当たる。
 */
export function isAuthServiceFailure(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) return true;
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? error.status
      : undefined;
  return (
    typeof status !== "number" ||
    status === 0 ||
    status === 429 ||
    status >= 500
  );
}

/**
 * ログイン済みかどうかを確かめられなかったことを表す例外
 * 認証サーバー不通例外
 *
 * ページのガードと、未ログインなら別のページへ送る読み取りが投げる。
 * 「分からない」を「未ログイン」に読み替えて `/sign-in` や LP へ送ると、
 * ログイン済みの人が障害の間だけログアウトしたように見え、送られた先の
 * サインインも同じ障害で失敗する。投げればエラー境界（`error.tsx`）が受け、
 * 復旧後に「もう一度試す」で元の画面へ戻れる。
 *
 * Server Action は投げずに値で返す（`authenticateAndCheckBan` の
 * `serviceUnavailable`）。この例外は描画の経路だけで使う。
 */
export class AuthServiceUnavailableError extends Error {
  override readonly name = "AuthServiceUnavailableError";

  constructor() {
    super("The auth service could not verify the session");
  }
}

/**
 * 認証サーバーの失敗の分類（{@link classifyAuthFailure}）
 *
 * - `rateLimited` — 回数制限に当たった。「失敗」ではなく「しばらく待って」と案内する
 * - `serviceUnavailable` — 認証サーバーが答えられなかった（{@link isAuthServiceFailure}）。
 *   入力の誤りと言わず、共通の「時間をおいて」の文言を出し、ログに残す
 * - `rejected` — 認証サーバーが入力を受け付けなかった。操作ごとの失敗に写す
 */
export type AuthFailureKind = "rateLimited" | "serviceUnavailable" | "rejected";

/**
 * 認証の Server Action が受けた Supabase Auth の失敗を分類する
 * 認証失敗の分類
 *
 * 認証の Server Action（サインイン・登録・パスワード再設定・確認メールの再送・
 * パスワード設定のメール・メールアドレスの変更）はどれもこれを同じ順で通す。
 * 操作に固有のコード（`weak_password`・`email_exists` 等）は、呼び出し側が
 * これより先に見る。
 *
 * 1. 回数制限 — HTTP の 429 か、エラーコード `over_email_send_rate_limit`
 *    （認証メールの送信頻度制限。GoTrue の max_frequency / 1 時間あたりの
 *    送信上限で、429 以外の status で返ることがある）
 * 2. 認証サーバーが答えられなかった（{@link isAuthServiceFailure}）。429 も
 *    こちらに当たるので、1 を先に見る
 * 3. それ以外は認証サーバーが受け付けなかったもの
 */
export function classifyAuthFailure(error: {
  readonly status?: number;
  readonly code?: string;
}): AuthFailureKind {
  if (error.status === 429 || error.code === "over_email_send_rate_limit")
    return "rateLimited";
  if (isAuthServiceFailure(error)) return "serviceUnavailable";
  return "rejected";
}

/**
 * 認証サーバーの失敗のうち、操作に依らない 2 つを Server Action の返すコードにする
 * 認証障害のエラーコード
 *
 * 回数制限は `rateLimited`、認証サーバーが答えられなかった失敗は記録を残して
 * `serviceUnavailable`。認証サーバーが入力を受け付けなかったとき（`rejected`）は
 * undefined を返し、呼び出し側が操作ごとの失敗のコードに写す
 * （{@link classifyAuthFailure}）。
 *
 * @param tag - 記録に付ける発生箇所（{@link logExternalError}）
 */
export function authOutageErrorOf(
  tag: string,
  error: { readonly status?: number; readonly code?: string },
): "rateLimited" | "serviceUnavailable" | undefined {
  switch (classifyAuthFailure(error)) {
    case "rateLimited":
      return "rateLimited";
    case "serviceUnavailable":
      logExternalError(tag, "the auth server could not answer", error);
      return "serviceUnavailable";
    case "rejected":
      return undefined;
  }
}
