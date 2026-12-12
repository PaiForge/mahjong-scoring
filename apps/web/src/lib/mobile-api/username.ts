import "server-only";

import type { NextResponse } from "next/server";
import { z } from "zod";

import {
  isMobileUsernameErrorCode,
  type MobileRegisterUsernameRequest,
  type MobileUsernameErrorCode,
} from "@mahjong-scoring/features/account/mobile-api";

import { registerUsernameForUser } from "../users/register-username";

import { readAppUsageReport } from "./app-usage";
import { authorizeMobileRequest } from "./auth";
import { parseMobileBody } from "./request";
import { mobileDeleted, mobileJson } from "./response";

/** 要求の 1 項目の長さの上限。本当の上限は検証側が持つので、ここでは型と桁だけを見る */
const FIELD_MAX_LENGTH = 200;

/**
 * 本文の上限。{@link bodySchema} を通る本文がすべて収まる大きさにする
 * （本文の上限で、要求の形より先に何かを弾かない）。
 *
 * 項目はユーザー名と規約の版の 2 つで、どちらも最長 200（UTF-16 の単位）。
 * JSON の文字列では 1 単位が最悪 6 バイト（制御文字の `\uXXXX`。それ以外は
 * UTF-8 で 3 バイトまで、サロゲートの組は 2 単位で 4 バイト）になる。
 * 1 項目で 1200 バイト、2 項目で 2400 バイト、キーと括弧を足しても 4 KiB に収まる。
 */
const BODY_MAX_BYTES = 4 * 1024;

// 表示名は受け付けない（未知のキーとして捨てる）。理由は契約の
// `MobileRegisterUsernameRequest`
const bodySchema: z.ZodType<MobileRegisterUsernameRequest> = z.object({
  username: z.string().max(FIELD_MAX_LENGTH),
  termsVersion: z.string().max(FIELD_MAX_LENGTH).optional(),
});

/**
 * ユーザー名を決めてプロフィールを作る（アプリ向け）
 * ユーザー名登録API（アプリ向け）
 *
 * web の setup-username と同じ本体（`registerUsernameForUser`）を呼ぶ。
 * 表示名は渡さず、本体がユーザー名を流用する。
 * プロフィール未作成のユーザーが呼ぶので、認証はプロフィールの有無を問わない。
 * 入力の誤りは 422 で理由を返す。
 *
 * @design 利用規約の版は任意の項目で、無くても違っても断らない
 * アプリは表示して利用者が同意した版（`GET /me` の `termsVersion`）を
 * `termsVersion` で送り返し、現行版と一致すれば explicit が残る。無い・現行版と
 * 違うときもプロフィールを作り、deemed を記録する（`withoutAcceptance: "deem"`）。
 * ストアに出ている版のアプリ（1.2.2 以前）は同意の表示を持たず、強制更新も
 * できないので、断ると古い版で登録できなくなる。規約は利用をもって同意と
 * みなすと定め、アプリは規約へリンクしている。
 *
 * @design 記録する場所は申告のヘッダだけから決める
 * 同意の行の `platform` は要求の `X-App-Platform`（`readAppUsageReport`）で、
 * 無ければ null。`ios` に倒さないのは、ヘッダを付けない画面確認用の web 版
 * （react-native-web）を iOS と記録しないため（推定で埋めない）。
 */
export async function handleRegisterUsername(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "username");
  if (!auth.ok) return auth.response;
  const body = await parseMobileBody(request, bodySchema, BODY_MAX_BYTES);
  if (!body.ok) return body.response;

  const result = await registerUsernameForUser(
    auth.user.id,
    body.data.username,
    undefined,
    {
      shownVersion: body.data.termsVersion,
      platform: readAppUsageReport(request)?.platform ?? null,
      withoutAcceptance: "deem",
    },
  );
  if (!("error" in result)) return mobileJson({ success: true });
  // 認証を通った後に退会が受け付けられた（入口で弾いたときと同じ答え）
  if (result.error === "unauthorized") return mobileDeleted();
  // 同意の理由（terms_*）は deem では返らない。アプリの契約に無い理由を
  // 422 で漏らさず、起きたら想定外の失敗として扱う
  if (!isMobileUsernameErrorCode(result.error)) {
    throw new Error(`unexpected username registration error: ${result.error}`);
  }
  return mobileJson<{ error: MobileUsernameErrorCode }>(
    { error: result.error },
    { status: 422 },
  );
}
