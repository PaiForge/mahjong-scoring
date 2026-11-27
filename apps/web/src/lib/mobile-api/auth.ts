import "server-only";

import type { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import type { MobileApiErrorCode } from "@mahjong-scoring/features/account/mobile-api";

import { isAuthServiceFailure } from "../auth-service-failure";
import { type AuthUser, userToAuthUser } from "../auth-user";
import { getClientIp } from "../client-ip";
import { getAccountStanding } from "../ban";
import { getProfileCoreByUserId } from "../db/queries";
import { getSupabasePublicEnv } from "../supabase/env";
import {
  IP_RATE_LIMITS,
  checkIpRateLimitGuard,
  enforceUserRateLimit,
  type IpRateLimitConfig,
} from "../rate-limit-ip";

import { recordAppUsage } from "./app-usage";
import {
  mobileJson,
  mobileRateLimited,
  mobileUsernameRequired,
} from "./response";

/**
 * アプリ向け API の認証で弾く理由（意味はアプリと共有する `MobileApiErrorCode` の TSDoc）
 */
export type MobileAuthErrorCode = Exclude<MobileApiErrorCode, "rateLimited">;

/** アプリ向け API の認証を通ったユーザーとプロフィールの状態 */
export interface MobileAuthContext {
  readonly user: AuthUser;
  /**
   * ユーザー名を決めたプロフィール。未作成（登録直後でユーザー名を
   * 決めていない）なら undefined。退会済みはここに来る前に弾く
   */
  readonly profile: { readonly username: string } | undefined;
  /**
   * このユーザーにつながった Apple の連携の Apple のユーザー ID（ID トークンの
   * sub）。Apple でログインしたことが無ければ undefined
   */
  readonly appleSubject: string | undefined;
}

/** 認証サーバーが認めたユーザー */
interface VerifiedUser {
  readonly user: AuthUser;
  readonly appleSubject: string | undefined;
}

/**
 * `Authorization: Bearer <token>` からアクセストークンを取り出す
 * Bearerトークン取得
 *
 * 形式が違えば undefined。スキーム名は大文字小文字を区別しない（RFC 9110）。
 */
export function readBearerToken(request: Request): string | undefined {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1];
}

/**
 * Bearer トークンを認証サーバーに問い合わせて検証する
 * Bearerトークン検証
 *
 * @design getClaims ではなく getUser で検証する
 *
 * JWT の署名と期限だけを見る `getClaims` では、ログアウト・アカウント削除・
 * BAN の後もトークンの期限（1 時間）まで書き込めてしまう。web の書き込み
 * （`authenticateAndCheckBan`）が `getUser` で失効を即座に反映しているのと
 * 強さを揃える。読み取り専用の API で往復を削りたくなっても、ここは共有の
 * 入口なので緩めない。
 *
 * cookie を読む `lib/supabase/server.ts` のクライアントは使わない。
 * セッションを持たないクライアントにトークンを直接渡す。
 */
async function verifyBearerToken(
  token: string,
): Promise<VerifiedUser | "invalid" | "unavailable"> {
  const { url, publishableKey } = getSupabasePublicEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (user) {
    const apple = user.identities?.find(
      (identity) => identity.provider === "apple",
    );
    return {
      user: userToAuthUser(user),
      appleSubject: apple?.id,
    };
  }
  return isAuthServiceFailure(error) ? "unavailable" : "invalid";
}

/**
 * アプリ向け API の認証（トークン検証 + アカウントの状態）
 * アプリAPI認証
 *
 * ユーザーの ID は検証済みトークンからだけ取る。リクエスト本文の
 * userId を信じる経路を作らない。
 *
 * 退会を受け付けたユーザーは、退会の工程が終わるまでログインが生きている。
 * その間の要求は `deleted` で弾く（401 ではない — トークンは有効で、
 * 「このアカウントは退会を受け付けた」という答え。アプリはこれを受けて
 * 退会を受け付けた旨を伝え、端末のログインを捨てる）。退会の工程は
 * サーバーが進めるので、本人に何かをやり直させる必要は無い。
 *
 * プロフィール未作成は弾かない — ユーザー名の設定や退会はその状態から
 * 呼ぶので、要否は各 API が `profile` を見て決める。
 *
 * @param options.forAccountDeletion - 退会の受付として使う。BAN 中・退会処理中も通す
 * @param options.forBanNotice - BAN の知らせを読む。BAN 中も通す（退会処理中は弾く）
 */
async function authenticateMobileRequest(
  request: Request,
  {
    forAccountDeletion = false,
    forBanNotice = false,
  }: {
    readonly forAccountDeletion?: boolean;
    readonly forBanNotice?: boolean;
  } = {},
): Promise<MobileAuthContext | { error: MobileAuthErrorCode }> {
  const token = readBearerToken(request);
  if (!token) return { error: "unauthorized" };

  const verified = await verifyBearerToken(token);
  if (verified === "invalid") return { error: "unauthorized" };
  if (verified === "unavailable") return { error: "authUnavailable" };
  const { user, appleSubject } = verified;

  const [profile, standing] = await Promise.all([
    getProfileCoreByUserId(user.id),
    getAccountStanding(user.id),
  ]);
  if (!forAccountDeletion) {
    if (standing === "deleting") return { error: "deleted" };
    if (standing === "banned" && !forBanNotice) return { error: "banned" };
  }

  return {
    user,
    profile: profile ? { username: profile.username } : undefined,
    appleSubject,
  };
}

/** 認証で弾いた理由ごとの HTTP ステータス */
const MOBILE_AUTH_ERROR_STATUS = {
  unauthorized: 401,
  // トークンは有効で、アカウントが退会を受け付けた（401 にするとアプリの
  // 「古いトークンなら更新して送り直す」に回ってしまう）
  deleted: 403,
  banned: 403,
  // 再試行してよい失敗。アプリはログインを捨てない
  authUnavailable: 503,
} as const satisfies Record<MobileAuthErrorCode, number>;

/** 回数の上限を超えた要求への 429 */
function rateLimited(): {
  readonly ok: false;
  readonly response: NextResponse;
} {
  return {
    ok: false,
    response: mobileRateLimited(),
  };
}

type AuthorizeMobileResult =
  | ({ readonly ok: true } & MobileAuthContext)
  | { readonly ok: false; readonly response: NextResponse };

/**
 * アプリ向け Route Handler 共通の「レートリミット + 認証」前処理
 * アプリAPI認証前処理
 *
 * 超過は 429、未認証は 401、退会を受け付けた・BAN は 403、認証サーバーの障害は 503 の応答を
 * `{ ok: false, response }` で返す。
 *
 * @design Origin による CSRF 検証をしない
 *
 * 認証は `Authorization` ヘッダのトークンだけで、cookie を一切読まない
 * （フォールバックもしない）。ブラウザが勝手に添える資格情報に依存しない
 * ので、他サイトから被害者の権限で叩かせる CSRF が成立しない。web 向けの
 * `authorizeApiRequest`（`lib/api-auth.ts`）が Origin を見るのは cookie で
 * 認証するから。この 2 つを混ぜないこと — cookie を読み始めたら Origin 検証も要る。
 *
 * @design レートリミットは IP とユーザーの 2 段
 *
 * IP の枠は認証より前に数え、認証サーバーへの問い合わせ自体を絞る。
 * ユーザーの枠は認証の後に数え、回線を変えながら 1 アカウントで叩く経路を
 * 絞る。どちらも `rate-limit-ip.ts` のインメモリの枠を使うので、インスタンス
 * 間で共有されない制約も同じ（web の Server Action と同条件）。ユーザーの枠は
 * `enforceUserRateLimit` で数え、IP の枠と混ざらない。
 *
 * @param rateLimitKey - レートリミットのアクションキー（`IP_RATE_LIMITS` のキー）
 * @param options.config - レートリミット設定（省略時は `IP_RATE_LIMITS[rateLimitKey]`）
 * @param options.forAccountDeletion - 退会の受付として使う（退会の API だけ）。
 *   BAN 中・退会処理中も通す（本人による退会は BAN の対象にしない。受付は冪等）
 * @param options.forBanNotice - BAN の知らせ（理由）を読む API だけ。BAN 中も通す
 *
 * 通った要求は、アプリの利用として記録する（`recordAppUsage`。退会の受付を除く。
 * BAN の知らせを読む要求は BAN 中でもアプリを開いているので記録する）。
 */
export async function authorizeMobileRequest(
  request: Request,
  rateLimitKey: keyof typeof IP_RATE_LIMITS,
  options: {
    readonly config?: Readonly<IpRateLimitConfig>;
    readonly forAccountDeletion?: boolean;
    readonly forBanNotice?: boolean;
  } = {},
): Promise<AuthorizeMobileResult> {
  const config = options.config ?? IP_RATE_LIMITS[rateLimitKey];

  if (checkIpRateLimitGuard(await getClientIp(), rateLimitKey, config)) {
    return rateLimited();
  }

  const auth = await authenticateMobileRequest(request, options);
  if ("error" in auth) {
    return {
      ok: false,
      response: mobileJson(
        { error: auth.error },
        { status: MOBILE_AUTH_ERROR_STATUS[auth.error] },
      ),
    };
  }

  if (enforceUserRateLimit(auth.user.id, rateLimitKey, config)) {
    return rateLimited();
  }

  // 退会の受付は退会処理中の人も通すので、利用を記録しない（記録すると
  // 退会の工程が消した行を作り直す。`app-usage.ts`）
  if (!options.forAccountDeletion) recordAppUsage(request, auth.user.id);

  return { ok: true, ...auth };
}

/** ユーザー名を決めたプロフィールが必ずある、認証を通ったユーザーの状態 */
export type MobileProfileAuthContext = Omit<MobileAuthContext, "profile"> & {
  readonly profile: NonNullable<MobileAuthContext["profile"]>;
};

type AuthorizeMobileProfileResult =
  | ({ readonly ok: true } & MobileProfileAuthContext)
  | { readonly ok: false; readonly response: NextResponse };

/**
 * {@link authorizeMobileRequest} を通し、ユーザー名を決める前なら 409 で弾く
 * アプリAPIユーザー名必須認証前処理
 *
 * 応答の順序は {@link authorizeMobileRequest} の 429 → 401 / 403 / 503 の後に
 * 409 `usernameRequired`（`mobileUsernameRequired`）。通った結果の `profile` は
 * 非 null に絞られているので、呼び出し側に確認が残らない。
 *
 * @design 認可の関数を別に足し、`authorizeMobileRequest` は変えない
 *
 * ユーザー名を要るハンドラが「認可 → プロフィールが無ければ 409」の同じ 2 行を
 * 並べていたので、ここに内包した。`authorizeMobileRequest` に「ユーザー名を要る」
 * オプションを足す案は採らない — 戻り値の `profile` の型が null 可のまま絞れず、
 * 呼び出し側に非 null の確認が残るため。ユーザー名を確かめずに読む API（ランキングの
 * 順位など、意図して確かめないもの）は `authorizeMobileRequest` のまま使う。
 *
 * @param rateLimitKey - レートリミットのアクションキー（`IP_RATE_LIMITS` のキー）
 * @param options - {@link authorizeMobileRequest} の options にそのまま渡す
 */
export async function authorizeMobileProfileRequest(
  request: Request,
  rateLimitKey: keyof typeof IP_RATE_LIMITS,
  options: Parameters<typeof authorizeMobileRequest>[2] = {},
): Promise<AuthorizeMobileProfileResult> {
  const auth = await authorizeMobileRequest(request, rateLimitKey, options);
  if (!auth.ok) return auth;
  const { profile } = auth;
  if (!profile) return { ok: false, response: mobileUsernameRequired() };
  return { ...auth, profile };
}
