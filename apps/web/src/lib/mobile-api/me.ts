import "server-only";

import type { NextResponse } from "next/server";

import type { MobileMeResponse } from "@mahjong-scoring/features/account/mobile-api";

import { logExternalError } from "../log-error";
import { getProfileCardByUserId } from "../db/queries";
import { CURRENT_TERMS_VERSION } from "../legal/terms";
import { authorizeMobileRequest } from "./auth";
import { mobileJson } from "./response";

/**
 * ログイン中のアカウントの状態をアプリに返す
 * アカウント状態API（アプリ向け）
 *
 * アプリは起動時とログイン直後にこれを読み、ログインが生きているか
 * （401 ならログアウト状態へ戻す）と、ユーザー名を決めたか（`profile`）を知る。
 *
 * アバターの URL はホームのヘッダーの飾りなので、読めなくても応答は失敗に
 * しない（ログインの生死とユーザー名の有無はアプリの導線を決めるため、
 * アバターの読み取りの失敗で巻き添えにしない）。
 *
 * 現行の利用規約の版（`termsVersion`）はプロフィールの有無に依らず常に返す。
 * アプリはユーザー名の設定画面でこの版を表示に添え、同意と一緒に送り返す。
 *
 * @design 規約の版はこの応答で配り、専用の API を足さない
 * アプリは規約を外部ブラウザで開くので、版を自分では知らない。ビルドに定数を
 * 埋めると、改訂のたびに古いビルドが現行版と食い違う。この応答はユーザー名の
 * 設定画面の直前に必ず読むので、往復も増えない。同意を聞き直す画面は今は
 * 無いので、専用の API は要るときに足す。
 */
export async function handleReadAccount(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "readMobileAccount");
  if (!auth.ok) return auth.response;
  const userId = auth.user.id;
  const termsVersion = CURRENT_TERMS_VERSION;
  if (!auth.profile)
    return mobileJson<MobileMeResponse>({
      userId,
      profile: null,
      termsVersion,
    });
  const avatarUrl = await readAvatarUrl(userId);
  return mobileJson<MobileMeResponse>({
    userId,
    profile: {
      username: auth.profile.username,
      ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    },
    termsVersion,
  });
}

async function readAvatarUrl(userId: string): Promise<string | undefined> {
  try {
    const profile = await getProfileCardByUserId(userId);
    return profile?.avatarUrl ?? undefined;
  } catch (error) {
    logExternalError(
      "GET /api/mobile/v1/me",
      "アバターの読み取りに失敗",
      error,
    );
    return undefined;
  }
}
