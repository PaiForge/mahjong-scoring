import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isMobileApiErrorCode,
  isMobileSignUpErrorCode,
  MOBILE_SIGN_UP_API_PATH,
  type MobileSignUpErrorCode,
  type MobileSignUpRequest,
} from "@mahjong-scoring/features/account/mobile-api";

import { SITE_URL } from "../lib/app-site-url";
import { errorOf } from "./api-failure";

/**
 * メールアドレスとパスワードでの登録（アプリ）
 * メール登録（アプリ）
 *
 * @description
 * 登録は web のアプリ向け API（`/api/mobile/v1/sign-up`）を通す。アプリから
 * 認証サーバーの `signUp` を直接呼ばない（ESLint が弾く）。web の登録と同じ
 * 本体が、同じアドレスの確認されないまま残った登録を作り直し、アドレス単位の
 * 回数の上限を数える。確認メールにはアプリで入力する 6 桁の確認コードが載る。
 *
 * コードの確認は認証サーバーへ直接行い（{@link confirmSignUpCode}）、通ったら
 * この端末で入力したパスワードを設定し直す。そのため入力したパスワードを、
 * 確認が済むまでメモリにだけ持つ（{@link rememberPendingSignUp}）。画面の
 * パラメータや端末の保存先には入れない。
 *
 * このモジュールは React Native に触れない（テストから読む）。
 */

/** 登録の要求の失敗 */
export type SignUpRequestFailure =
  MobileSignUpErrorCode | "rateLimited" | "network" | "unknown";

/**
 * 登録を要求する。確認コードのメールが送られる
 * 登録要求
 *
 * 同じアドレスでもう一度呼ぶと、前の登録（未確認）は作り直され、前のコードは
 * 使えなくなる。確認コードの再送もこれで行う — 認証サーバーの再送は、web で
 * 始めた登録にはリンクの形のメールを送るため。
 *
 * @returns 成功なら undefined、失敗ならその理由
 */
export async function requestEmailSignUp(
  input: MobileSignUpRequest,
): Promise<SignUpRequestFailure | undefined> {
  let response: Response;
  try {
    response = await fetch(`${SITE_URL}${MOBILE_SIGN_UP_API_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return "network";
  }
  if (response.ok) return undefined;
  const error = await errorOf(response);
  if (isMobileSignUpErrorCode(error)) return error;
  if (isMobileApiErrorCode(error) && error === "rateLimited")
    return "rateLimited";
  return "unknown";
}

/** 確認を待っている登録（入力したパスワードを含む。メモリにだけ持つ） */
interface PendingSignUp {
  readonly email: string;
  readonly password: string;
}

let pendingSignUp: PendingSignUp | undefined;

/**
 * 確認を待っている登録を覚える（前のものは捨てる）
 * 確認待ちの登録の記憶
 *
 * アプリを終了すると消える。そのときは登録からやり直してもらう（確認コードの
 * 画面がパスワードを持たないまま確認すると、誰のパスワードのアカウントか
 * 分からないため）。
 */
export function rememberPendingSignUp(signUp: PendingSignUp): void {
  pendingSignUp = { email: signUp.email.trim(), password: signUp.password };
}

/**
 * そのアドレスの確認を待っている登録。無ければ undefined
 * 確認待ちの登録の読み取り
 *
 * アドレスは大文字小文字を区別せずに比べる（認証サーバーと同じ）。
 */
export function pendingSignUpFor(email: string): PendingSignUp | undefined {
  return pendingSignUp?.email.toLowerCase() === email.trim().toLowerCase()
    ? pendingSignUp
    : undefined;
}

/** 確認を待っている登録を忘れる（確認が済んだ・登録をやめた） */
export function forgetPendingSignUp(): void {
  pendingSignUp = undefined;
}

/**
 * 確認コードの確認の結果
 *
 * - `ok: true` — アドレスは確認済みで、セッションは保存された。`passwordSet` は
 *   登録の画面で入力したパスワードがアカウントのパスワードになったか。false は
 *   確認の後の設定だけが失敗したことを表す
 * - `ok: false` — コードが通らなかった。`code` は認証サーバーのエラーコード
 *   （`otp_expired` 等）、`status` は HTTP ステータス（回数の上限・通信断の判定用）
 */
export type ConfirmSignUpResult =
  | { readonly ok: true; readonly passwordSet: boolean }
  | {
      readonly ok: false;
      readonly code: string | undefined;
      readonly status: number | undefined;
    };

/**
 * 確認コードを確かめ、登録の画面で入力したパスワードをアカウントのパスワードにする
 * 確認コードの確認
 *
 * 2 段目がある理由: web は確認を自分のサーバーで受け、確認したのが登録した
 * ブラウザかを照合する。アプリは認証サーバーへ直接 `verifyOtp` するので、その
 * 照合が無い。登録の作り直しの後・確認の前に他人が同じアドレスでもう一度登録
 * すると、確認されるアカウントのパスワードは他人のものになる。そこで確認が
 * 通った直後に、この端末で入力したパスワードを `updateUser` で設定し直す。
 * ユーザー自身のセッションで変えるので、認証サーバーはこのセッション以外を
 * 失効させる（他人が古いパスワードで開いたセッションも切れる）。
 *
 * `same_password` は設定できたとみなす — 同じアドレスに 1 度だけ登録した
 * ふつうの場合はこれが返る。
 *
 * 設定に失敗したら 1 度だけやり直し、それでも失敗したら `{ ok: true,
 * passwordSet: false }` を返す。アドレスは確認済みでコードも使い切って
 * いるので、失敗として返すと通るはずのないコードの画面に人を残すことになる。
 */
export async function confirmSignUpCode(
  auth: Pick<SupabaseClient["auth"], "verifyOtp" | "updateUser">,
  input: {
    readonly email: string;
    readonly token: string;
    readonly password: string;
  },
): Promise<ConfirmSignUpResult> {
  const { error: verifyError } = await auth.verifyOtp({
    email: input.email,
    token: input.token,
    type: "email",
  });
  if (verifyError)
    return { ok: false, code: verifyError.code, status: verifyError.status };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { error } = await auth.updateUser({ password: input.password });
      if (!error || error.code === "same_password")
        return { ok: true, passwordSet: true };
    } catch {
      // 通信の失敗も同じくやり直す
    }
  }
  return { ok: true, passwordSet: false };
}
