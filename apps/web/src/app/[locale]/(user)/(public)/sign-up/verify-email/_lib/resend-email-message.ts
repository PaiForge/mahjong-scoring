import type { ResendEmailError } from "../_actions/resend-email";

type ResendEmailMessageKey = "rateLimited" | "resendError";

/**
 * 確認メール再送エラーに対応する翻訳キー（`verifyEmail` の）を返す。
 * `serviceUnavailable` は共通の文言（`common.serviceUnavailable`）なので呼び出し側が写す。
 * 確認メール再送エラー表示
 */
export function resendEmailMessageKey(
  error: Exclude<ResendEmailError, "serviceUnavailable">,
): ResendEmailMessageKey {
  switch (error) {
    case "rateLimited":
      return "rateLimited";
    case "resendFailed":
      return "resendError";
    default: {
      const exhaustive: never = error;
      return exhaustive;
    }
  }
}
