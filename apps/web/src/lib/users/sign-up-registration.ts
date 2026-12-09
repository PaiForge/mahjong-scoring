/**
 * メールの確認を、その登録をしたブラウザに結び付けるための cookie
 * 登録ブラウザの照合
 *
 * @description
 * web の登録が通ったら、作ったユーザーの id を httpOnly の cookie
 * （{@link SIGN_UP_REGISTRATION_COOKIE}）に入れる。`/auth/callback` の
 * `type=signup` は、確認されたユーザーの id とこの cookie が一致したときだけ、
 * 登録のときのパスワードのままログインさせる。それ以外の確認（別のブラウザ・
 * メールアプリの中のブラウザ・アプリの旧版で始めた登録・この cookie が無かった
 * 頃の登録）も確認そのものは済ませるが、先に登録のパスワードを推測できない値に
 * 置き換え、`/reset-password` の {@link AFTER_SIGN_UP_MODE} でパスワードを
 * 決めてもらう。
 *
 * @design なぜ cookie で照合でき、何を防ぐか
 *
 * 未確認のアドレスへの登録は、古い未確認の登録を消して新しいユーザーを作る
 * （`registerEmailAccount`）。確認されるアカウントのパスワードは「最後に登録した
 * 人のもの」になる。本人の登録から確認メールを開くまでの間に他人が同じアドレスで
 * 登録し直すと、本人がいちばん新しいメールを開いたときに他人のパスワードが有効に
 * なる。登録ごとに id が変わるので「このブラウザが確認されるユーザーの id を
 * 持っている」は「このブラウザで、これから有効になるパスワードを入力した」と同じ
 * 意味になる。
 *
 * 比べるのは id の一致なので、cookie の寿命は正しい登録者がそのまま入れる期間を
 * 決めるだけで、受け入れる範囲は広げない。
 *
 * アプリの登録はこの cookie を持たない（アプリは確認のコードを入れた端末で
 * パスワードを設定し直す）。
 *
 * `server-only` にしないのは、値の定数だけで、クライアントのフォームも
 * {@link AFTER_SIGN_UP_MODE} を読むため。
 */

/** このブラウザが作った登録のユーザー id を持つ cookie */
export const SIGN_UP_REGISTRATION_COOKIE = "ms_sign_up_registration";

/**
 * {@link SIGN_UP_REGISTRATION_COOKIE} の属性。消すときも同じ `path` を使う
 *
 * - `httpOnly` — ページのスクリプトが読む理由が無い
 * - `path: "/auth/callback"` — 読むのはこのルートだけなので、他の要求に付けない
 * - `maxAge` 1 日 — 確認メールの再送は同じ登録のリンクの期限を延ばすので、
 *   1 本のリンクの期限（`otp_expiry`）より長く持つ。長く持っても、比べるのは
 *   id の一致なので照合は緩まない
 */
export const SIGN_UP_REGISTRATION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/auth/callback",
  maxAge: 60 * 60 * 24,
} as const;

/** `/reset-password` の表示を切り替えるクエリ */
export const RESET_PASSWORD_MODE_PARAM = "mode";

/**
 * 登録したのとは別のブラウザでメールを確認した人の `/reset-password`
 *
 * アドレスは確認済みでログインしているが、登録のパスワードは置き換えてあるので、
 * ここでパスワードを決めてからユーザー名の設定へ進む。
 */
export const AFTER_SIGN_UP_MODE = "after-sign-up";
