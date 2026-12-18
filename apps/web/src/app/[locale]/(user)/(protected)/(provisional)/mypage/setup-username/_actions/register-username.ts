"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-types";
import { guardUserAction } from "@/lib/action-guard";
import type { UserActionGuardErrorCode } from "@/lib/action-guard";
import { registerUsernameForUser } from "@/lib/users/register-username";
import type { UsernameRegistrationError } from "@/lib/users/register-username";

/** ユーザー名登録の失敗理由 */
export type RegisterUsernameError =
  UserActionGuardErrorCode | UsernameRegistrationError;

/**
 * ユーザー名と表示名の形。規則（文字種・長さ・禁止語）は `registerUsernameForUser`
 * が見るので、ここは文字列であることと、検証に掛ける長さの天井だけを見る
 */
const argsSchema = z.tuple([
  z.string().max(200),
  z.string().max(200).nullish(),
]);

/**
 * ユーザー名登録 Server Action。
 * 初回ログイン後にプロフィールを作成する。
 *
 * 登録の本体は `registerUsernameForUser()`（src/lib/users/register-username.ts）に
 * 集約している（アプリ向け API と共有）。ここでは認証とレート制限だけを担う。
 * web のフォームは利用規約への同意を必ず表示するので、現行版への同意が無い
 * 登録は断る（`withoutAcceptance: "refuse"`）。
 *
 * ユーザー名登録アクション
 *
 * @param username - 希望するユーザー名（前後の空白は呼び出し側で除去済みでもよい）
 * @param displayName - 表示名。未指定なら username を流用する
 * @param termsVersion - フォームが表示し、利用者がチェックして同意した規約の版。
 * Server Action の引数は外から任意の値で呼べるので、文字列でなければ版が無いものとして扱う
 */
export async function registerUsername(
  username: string,
  displayName: string | undefined,
  termsVersion: string,
): Promise<ActionResult<RegisterUsernameError>> {
  // 型は呼び出し側の約束でしかない。文字列でなければ未入力として返す
  const parsed = argsSchema.safeParse([username, displayName]);
  if (!parsed.success) return { error: "username_required" };
  const [parsedUsername, parsedDisplayName] = parsed.data;
  const guard = await guardUserAction("username");
  if ("error" in guard) {
    return guard;
  }
  // 型の注記はクライアントの約束でしかない（要求の値なので型を信じない）
  const shownVersion: unknown = termsVersion;
  return registerUsernameForUser(
    guard.user.id,
    parsedUsername,
    parsedDisplayName ?? undefined,
    {
      shownVersion: typeof shownVersion === "string" ? shownVersion : undefined,
      platform: "web",
      withoutAcceptance: "refuse",
    },
  );
}
