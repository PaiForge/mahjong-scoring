"use server";

import { revalidatePath } from "next/cache";

import {
  guardUserAction,
  type UserActionGuardErrorCode,
} from "@/lib/action-guard";
import type { ActionResult } from "@/lib/action-types";
import { logExternalError } from "@/lib/log-error";
import { clearYakuAnswers } from "@/lib/yaku-answers/store";
import { MYPAGE_WEAK_YAKU_PATH } from "@mahjong-scoring/features/routes";

export type ClearYakuAnswersError = UserActionGuardErrorCode | "clearFailed";

/**
 * 本人の役の解答の記録をすべて消す
 * 役の解答記録の全消去アクション
 *
 * 消すのはログイン中の本人の行だけ（対象を引数で受け取らない）。何度呼んでも同じ結果。
 */
export async function clearYakuAnswersAction(): Promise<
  ActionResult<ClearYakuAnswersError>
> {
  const guard = await guardUserAction("clearYakuAnswers");
  if ("error" in guard) return guard;
  try {
    await clearYakuAnswers(guard.user.id);
  } catch (error) {
    logExternalError(
      "clearYakuAnswers",
      "failed to clear yaku answer records",
      error,
    );
    return { error: "clearFailed" };
  }
  revalidatePath(MYPAGE_WEAK_YAKU_PATH);
  return { success: true };
}
