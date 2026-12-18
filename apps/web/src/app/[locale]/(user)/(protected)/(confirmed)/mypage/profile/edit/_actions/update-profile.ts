"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-types";
import { guardUserAction } from "@/lib/action-guard";
import type { UserActionGuardErrorCode } from "@/lib/action-guard";
import {
  type ProfileUpdateError,
  updateProfileForUser,
} from "@/lib/users/update-profile";
import type { ProfileInput } from "@mahjong-scoring/features/profile/validation";

/** プロフィール更新の失敗理由 */
export type UpdateProfileError = UserActionGuardErrorCode | ProfileUpdateError;

export type UpdateProfileResult = ActionResult<UpdateProfileError>;

/**
 * 引数の形。項目ごとの上限・禁止語は `normalizeAndValidateProfile` が見るので、
 * ここは「5 つとも文字列」であることと、検証に掛ける長さの天井だけを見る
 * （Server Action は任意の本文で呼べる。文字列でない値は `.trim()` で投げる）
 */
const profileField = z.string().max(2000);
const profileInputSchema = z.object({
  displayName: profileField,
  bio: profileField,
  xUsername: profileField,
  instagramUsername: profileField,
  youtubeHandle: profileField,
});

/**
 * プロフィール（表示名・自己紹介・SNS）の更新 Server Action。
 * アバター画像は別途 /api/profile/avatar で扱う。本体はアプリ向け API と
 * 共有する `updateProfileForUser`。
 * プロフィール更新アクション
 */
export async function updateProfile(
  input: ProfileInput,
): Promise<UpdateProfileResult> {
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) return { error: "updateFailed" };
  const guard = await guardUserAction("updateProfile");
  if ("error" in guard) {
    return guard;
  }
  return updateProfileForUser(guard.user.id, parsed.data);
}
