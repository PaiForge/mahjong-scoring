/**
 * 登録をどこから始めたか。確認メールのテンプレートが読む
 * 登録元
 *
 * - `mobile` — アプリ。確認メールにアプリへ入力するコード（`{{ .Token }}`）を載せる
 * - 印が無い（web）— 確認メールに web の確認処理へのリンクを載せる
 *
 * 登録の本体（`email-sign-up.ts`）と、メールのテンプレートを生成するスクリプト
 * （`scripts/email-templates/contents.ts`）の両方が読むので、DB にも
 * `server-only` にも触れないこのファイルに置く。
 */
export type SignUpClient = "mobile";

/**
 * 登録元をユーザーのメタデータに残すキー
 * 登録元メタデータキー
 *
 * 確認メールのテンプレートが `{{ .Data.sign_up_client }}` で読み、コードと
 * リンクを切り替える。メタデータはユーザーに残るので、確認メールの再送も同じ
 * 形になる。名前を変えると、変える前に登録したユーザーへの再送がリンクの形に
 * 戻る。
 */
export const SIGN_UP_CLIENT_METADATA_KEY = "sign_up_client";
