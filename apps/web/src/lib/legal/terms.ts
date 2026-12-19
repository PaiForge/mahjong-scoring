/**
 * 利用規約の版と、同意の記録に使う値
 * 利用規約の定数
 *
 * `schema.ts` の CHECK もこの定数から組むため、`server-only` や ESM 専用の依存を
 * 入れない（drizzle-kit は `schema.ts` を CommonJS で読む）。判定と記録は隣の
 * `terms-acceptance.ts`（サーバー専用）。
 */

import { MOBILE_APP_PLATFORMS } from "@mahjong-scoring/features/app-version/mobile-api";

/**
 * 現行の利用規約の版（最後に意味を変えた改定日）
 * 現行規約版
 *
 * @description
 * 版は規約の改定日 `YYYY-MM-DD` の 1 つだけで、規約ページの改定日の表示も
 * この定数を読む。同意の記録（`terms_acceptances.terms_version`）はこの値を持ち、
 * 現行版の行が無い会員は書き込み経路の安全網（`requireCurrentTermsAcceptance`）で
 * 止まる。
 *
 * @design 版と改定日を別に持たない
 * 別に持つと片方だけ直す。改定日そのものを版にすれば、表示と記録が食い違わない。
 *
 * @design 上げるのは条項の意味が変わるときだけ
 * 誤字・言い換え・訳の手直しでは上げない。上げると全会員が現行版の行を失うので、
 * 上げる変更には次のどちらかを同じ変更に含める:
 * - 聞き直す画面（次の書き込みの前に、新しい版への同意を取り直す）
 * - 告知したうえでの `deemed` のマイグレーション（既存会員に新しい版の
 *   `deemed` の行を入れる。表と記録を同時に出して「行が無い会員」の期間を作らない）
 * どちらも無いまま上げると、全会員がプロフィールの更新とアバターの保存で
 * 断られ続ける。手順は `apps/web/docs/terms-revision.md`。
 *
 * @design `2026-12-12` は記録を始めた版
 * この改訂は同意の記録を始めることの開示だけで、義務・禁止・対応は増えない。
 * 規約の「変更後の規約は掲載した時点で効力を生じる」と「利用をもって同意と
 * みなす」を根拠に、既存会員はこの版に対する `deemed` を表の作成と同じ
 * マイグレーションで持つ。初回の記録なので、みなす版はこの改訂後の版しか
 * 選べない（改訂前の版で入れると、登録直後から全員が現行版の行を持たない）。
 */
export const CURRENT_TERMS_VERSION = "2026-12-12";

/**
 * 同意の取り方
 * - `explicit`: 利用者が同意の表示を見てチェックした
 * - `deemed`: 聞かれていない。規約の「利用をもって同意とみなす」による
 */
export const TERMS_ACCEPTANCE_METHODS = ["explicit", "deemed"] as const;

/** 同意の取り方（{@link TERMS_ACCEPTANCE_METHODS}） */
export type TermsAcceptanceMethod = (typeof TERMS_ACCEPTANCE_METHODS)[number];

/**
 * 同意を記録した場所。アプリは要求の申告（X-App-Platform）。分からなければ null を入れる
 *
 * 申告は偽れるので、権利の判定には使わない。
 */
export const TERMS_ACCEPTANCE_PLATFORMS = [
  "web",
  ...MOBILE_APP_PLATFORMS,
] as const;

/** 同意を記録した場所（{@link TERMS_ACCEPTANCE_PLATFORMS}） */
export type TermsAcceptancePlatform =
  (typeof TERMS_ACCEPTANCE_PLATFORMS)[number];

/** 現行版への同意が無いときに書き込み経路が返す理由（辞書 `profileEdit.termsAcceptanceRequired`） */
export const TERMS_ACCEPTANCE_REQUIRED_ERROR = "termsAcceptanceRequired";
