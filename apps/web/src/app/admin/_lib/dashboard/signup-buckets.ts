/**
 * 登録したアカウントの分け方
 * 登録の区分
 *
 * ダッシュボードの期間別とサマリーが同じ規則で分けるための純粋関数。
 */
import {
  type KnownAuthProvider,
  KNOWN_AUTH_PROVIDERS,
  isKnownAuthProvider,
} from "@mahjong-scoring/features/account/auth-provider";

import {
  TERMS_ACCEPTANCE_PLATFORMS,
  type TermsAcceptancePlatform,
} from "@/lib/legal/terms";

/**
 * 登録の進み具合
 * 登録の進み具合
 *
 * 認証ユーザーは登録フォームを送った時点（または Google / Apple から戻った時点）で
 * できる。ユーザー名を決めてプロフィールができると登録が終わる。
 *
 * 終わっていない 2 つを分けるのは原因が違うため — メール未確認は届かないメールや
 * 使い捨てのアドレス、ユーザー名未設定は設定画面での離脱を指す。
 */
export const SIGNUP_PROGRESSES = [
  "completed",
  "noUsername",
  "emailUnconfirmed",
] as const;
export type SignupProgress = (typeof SIGNUP_PROGRESSES)[number];

/** 登録の進み具合。プロフィールがあれば、メール確認の値に依らず登録済み */
export function signupProgressOf(
  user: { readonly email_confirmed_at?: string | null },
  hasProfile: boolean,
): SignupProgress {
  if (hasProfile) return "completed";
  return user.email_confirmed_at ? "noUsername" : "emailUnconfirmed";
}

/** 登録した方法（最初に使ったログイン方法） */
export const SIGNUP_METHODS = [...KNOWN_AUTH_PROVIDERS, "unknown"] as const;
export type SignupMethod = KnownAuthProvider | "unknown";

/** 登録した方法。後から連携した方法は見ない */
export function signupMethodOf(user: {
  readonly app_metadata: { readonly provider?: string };
}): SignupMethod {
  const { provider } = user.app_metadata;
  return isKnownAuthProvider(provider) ? provider : "unknown";
}

/** 登録した場所。記録の無い人は `unrecorded` */
export const SIGNUP_PLATFORMS = [
  ...TERMS_ACCEPTANCE_PLATFORMS,
  "unrecorded",
] as const;
export type SignupPlatform = TermsAcceptancePlatform | "unrecorded";

const knownPlatforms: ReadonlySet<string> = new Set(TERMS_ACCEPTANCE_PLATFORMS);

/** 登録した場所。`platform` は登録時の規約の同意に残る申告の値 */
export function signupPlatformOf(
  platform: string | null | undefined,
): SignupPlatform {
  return isTermsAcceptancePlatform(platform) ? platform : "unrecorded";
}

function isTermsAcceptancePlatform(
  value: string | null | undefined,
): value is TermsAcceptancePlatform {
  return value != null && knownPlatforms.has(value);
}
