import {
  SITE_NAME,
  appCodeCondition,
  callbackHref,
  emailSubject,
  type EmailCodeCopy,
  type EmailCopy,
  type EmailTemplateContent,
} from "./contents";

/**
 * 1 言語ぶんの段（見出し・本文・ボタン・注記）
 *
 * 段ごとに `lang` を付ける。読み上げと自動翻訳が、日本語と英語の段を
 * それぞれの言語として扱えるようにするため。
 *
 * @param copy - その言語の文言
 * @param href - その言語のボタンのリンク先
 * @param lang - 段の言語（`lang` 属性）
 * @param divider - 前の段との区切りの線を引く（2 段目以降）
 */
function renderSection(
  copy: EmailCopy,
  href: string,
  lang: string,
  divider: boolean,
): string {
  const border = divider ? " border-top: 1px solid #e5e5e5;" : "";
  return `            <tr>
              <td lang="${lang}" style="padding: 32px;${border}">
                <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #1a1a1a;">${copy.heading}</h2>
                <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #444444;">
                  ${copy.body}
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding: 8px 0;">
                      <a href="${href}" target="_blank" style="display: inline-block; padding: 12px 32px; background-color: #1a1a1a; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 500; border-radius: 6px;">
                        ${copy.button}
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin: 24px 0 0; font-size: 13px; line-height: 1.6; color: #888888;">
                  ${copy.note}
                </p>
              </td>
            </tr>`;
}

/**
 * アプリで入力する確認コードの段（見出し・本文・コード・注記）
 *
 * コードは Supabase が送信時に差し込む `{{ .Token }}`。選んで写しやすいよう
 * 等幅の大きな字で、字間を空けて出す。リンクは置かない — アプリから登録した
 * 人がリンクをブラウザで開くと、登録したブラウザでないのでパスワードの
 * 設定し直しを求められる（`src/lib/users/sign-up-registration.ts`）。
 *
 * @param copy - その言語の文言
 * @param lang - 段の言語（`lang` 属性）
 * @param divider - 前の段との区切りの線を引く（2 段目以降）
 */
function renderCodeSection(
  copy: EmailCodeCopy,
  lang: string,
  divider: boolean,
): string {
  const border = divider ? " border-top: 1px solid #e5e5e5;" : "";
  return `            <tr>
              <td lang="${lang}" style="padding: 32px;${border}">
                <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #1a1a1a;">${copy.heading}</h2>
                <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #444444;">
                  ${copy.body}
                </p>
                <p style="margin: 0; padding: 16px 0; text-align: center; font-family: 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 32px; font-weight: 600; letter-spacing: 8px; color: #1a1a1a; background-color: #f5f5f5; border-radius: 6px;">{{ .Token }}</p>
                <p style="margin: 24px 0 0; font-size: 13px; line-height: 1.6; color: #888888;">
                  ${copy.note}
                </p>
              </td>
            </tr>`;
}

/**
 * 言語の段の並び（日本語 → 英語）
 *
 * 確認コードの文言を持つテンプレート（登録の確認）は、登録元で
 * コードの段とリンクの段を切り替える（{@link appCodeCondition}）。
 */
function renderSections(content: EmailTemplateContent): string {
  const links = `${renderSection(content.ja, callbackHref(content.type), "ja", false)}
${renderSection(content.en, callbackHref(content.type, "en"), "en", true)}`;
  if (content.appCode === undefined) return links;
  return `            ${appCodeCondition()}
${renderCodeSection(content.appCode.ja, "ja", false)}
${renderCodeSection(content.appCode.en, "en", true)}
            {{ else }}
${links}
            {{ end }}`;
}

/**
 * 認証メールの共通レイアウト
 * 認証メールレイアウト
 *
 * メールクライアントは外部 CSS も `<style>` も落とすため、テーブルレイアウトと
 * インライン CSS で組む。この枠は3通で完全に同じで、以前は 49 行を3ファイルに
 * コピーしていた。文言だけを {@link EmailTemplateContent} で受け取り、枠は
 * ここ1箇所に持つ。
 *
 * 本文は日本語の段 → 英語の段の順に並べ、段ごとにボタンを置く。日本語の
 * ボタンは `locale` 無し、英語のボタンは `&locale=en` 付きのリンクで、
 * `/auth/callback` がその言語のページに着かせる（併記の理由は `contents.ts`）。
 *
 * 出力は `supabase/templates/*.html` へそのまま書き出される。生成物は
 * リポジトリにコミットし続けること — Supabase CLI は `config.toml` の
 * `content_path` で静的ファイルを読むため、`supabase start` の時点で
 * ファイルが無いと起動できない。
 *
 * @param content - そのテンプレート固有の文言
 */
export function renderEmailTemplate(content: EmailTemplateContent): string {
  return `<!-- このファイルは scripts/generate-email-templates.ts の生成物。直接編集せず、文言は scripts/email-templates/contents.ts を変えて \`pnpm --filter web email:generate\` で作り直すこと -->
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${emailSubject(content)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5;">
      <tr>
        <td align="center" style="padding: 40px 20px;">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; max-width: 480px;">
            <tr>
              <td style="padding: 32px 32px 24px; text-align: center; border-bottom: 1px solid #e5e5e5;">
                <h1 style="margin: 0; font-size: 20px; font-weight: 600; color: #1a1a1a;">${SITE_NAME}</h1>
              </td>
            </tr>
${renderSections(content)}
            <tr>
              <td style="padding: 24px 32px; border-top: 1px solid #e5e5e5; text-align: center;">
                <p style="margin: 0; font-size: 12px; color: #aaaaaa;">${SITE_NAME}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}
