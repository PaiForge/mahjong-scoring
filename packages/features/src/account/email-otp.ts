/**
 * メールで送る確認コード（とメールのリンク）の有効期限（分）
 * メール確認コードの有効期限
 *
 * 認証サーバーの設定（`apps/web/supabase/config.toml` の `[auth.email] otp_expiry`
 * と、本番の Dashboard の Email OTP Expiration）と同じ値にする。確認メールの
 * 文言（web の `scripts/email-templates/contents.ts`）とアプリの確認コードの
 * 画面がこれを出す。config.toml との食い違いは web の
 * `generate-email-templates.test.ts` が落とす。
 *
 * アプリの登録は 6 桁のコードを入力させるので、総当たりへの守りが認証サーバーの
 * IP 単位の確認の回数とこの期限だけになる。既定の 1 時間より短くしている。
 */
export const EMAIL_OTP_EXPIRY_MINUTES = 15;
