import "server-only";

import { Resend } from "resend";

import { logExternalError } from "@/lib/log-error";

/**
 * Resend で送信元ドメインを認証していない環境向けの送信元。
 * Resend が用意しているテスト用アドレスで、アカウント所有者のメールアドレス
 * 宛てにしか届かない。本番では `CONTACT_FROM_EMAIL` を必ず設定する
 */
const FALLBACK_FROM_EMAIL = "onboarding@resend.dev";

/** 運営宛てのメールを Resend で送るための設定 */
export interface OperatorMailConfig {
  readonly apiKey: string;
  /** 送信元 */
  readonly from: string;
  /** 受信する運営のメールアドレス */
  readonly to: string;
}

/**
 * 運営宛てのメール（お問い合わせ・通報の知らせ）の送信設定を環境変数から読む
 * 運営宛てメール設定
 *
 * 環境変数:
 * - `RESEND_API_KEY` — 必須
 * - `CONTACT_TO_EMAIL` — 必須。受信する運営のメールアドレス
 * - `CONTACT_FROM_EMAIL` — Resend で認証済みドメインのアドレス。
 *   未設定なら Resend のテスト用アドレスから送る
 *
 * 必須の値が欠けていれば undefined。送れないときにどう振る舞うか
 * （失敗を返すか、記録だけして続けるか）は呼び出し側が決める。
 */
export function readOperatorMailConfig(): OperatorMailConfig | undefined {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) return undefined;
  return {
    apiKey,
    from: process.env.CONTACT_FROM_EMAIL || FALLBACK_FROM_EMAIL,
    to,
  };
}

/** 運営宛てのメール 1 通の中身。送信元・宛先は {@link readOperatorMailConfig} が決める */
export interface OperatorMail {
  readonly subject: string;
  readonly text: string;
  readonly html?: string;
  /** 運営がメーラーの「返信」で返す先（お問い合わせの送り主） */
  readonly replyTo?: string;
}

/**
 * 運営宛てのメールの送信結果
 *
 * - `sent` — Resend が受け付けた
 * - `notConfigured` — 送信設定が揃っておらず送らなかった
 * - `failed` — Resend がエラーを返した、または例外で落ちた
 */
export type OperatorMailResult = "sent" | "notConfigured" | "failed";

/**
 * 運営宛てのメールを Resend で送る
 * 運営宛てメール送信
 *
 * 設定の読み込み・Resend の呼び出し・失敗のログ（未設定・API のエラー・例外）を
 * まとめる。どの失敗も例外にせず結果で返すので、送れないときにどう振る舞うか
 * （失敗を返すか、記録だけして続けるか）は呼び出し側が決める。
 *
 * @param tag - ログの発生箇所（例: "sendContactMail"）
 * @param mail - 件名と本文
 * @param unconfiguredNote - 設定が無いときのログの末尾（「〜が未設定のため」に続ける。
 *   例: "送信できません"）
 */
export async function sendOperatorMail(
  tag: string,
  mail: OperatorMail,
  unconfiguredNote: string,
): Promise<OperatorMailResult> {
  const config = readOperatorMailConfig();
  if (!config) {
    console.error(
      `[${tag}] RESEND_API_KEY / CONTACT_TO_EMAIL が未設定のため${unconfiguredNote}`,
    );
    return "notConfigured";
  }
  try {
    const { error } = await new Resend(config.apiKey).emails.send({
      from: config.from,
      to: config.to,
      ...mail,
    });
    if (error) {
      logExternalError(tag, "Resend API error", error);
      return "failed";
    }
  } catch (cause) {
    // SDK は API のエラーを戻り値で返すが、ネットワーク断などは例外で来る
    logExternalError(tag, "送信に失敗しました", cause);
    return "failed";
  }
  return "sent";
}
