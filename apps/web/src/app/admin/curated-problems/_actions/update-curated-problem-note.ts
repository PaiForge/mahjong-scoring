"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-types";
import { extractPgErrorCode } from "@/lib/db/extract-pg-error-code";
import { logExternalError } from "@/lib/log-error";

import { requireAdminActor } from "../../_lib/auth";
import { isUuidShape } from "../../_lib/uuid";
import { curatedProblemNoteSchema } from "../_lib/input";
import { updateCuratedProblemNote as saveNote } from "../_lib/store";

/** メモの更新の失敗理由 */
export type UpdateCuratedProblemNoteError =
  "unauthorized" | "errorInvalidInput" | "errorNotFound" | "errorSaveFailed";

/**
 * 作成した問題のメモを書き換える
 * 作成した問題のメモ更新
 *
 * 書き換える前後のメモを監査ログに残す（`_lib/store.ts`）。
 *
 * @param id - 作成した問題の id（未検証）
 * @param note - メモ（未検証）
 */
export async function updateCuratedProblemNote(
  id: unknown,
  note: unknown,
): Promise<ActionResult<UpdateCuratedProblemNoteError>> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;

  // uuid の形でない ID を uuid 列と比べると Postgres が投げる
  if (!isUuidShape(id)) return { error: "errorNotFound" };
  const parsed = curatedProblemNoteSchema.safeParse(note);
  if (!parsed.success) return { error: "errorInvalidInput" };

  try {
    const updated = await saveNote(id, parsed.data, admin);
    if (!updated) return { error: "errorNotFound" };
  } catch (error) {
    // Drizzle の失敗のメッセージは SQL のパラメータ（メモ）を含むのでコードだけを残す
    logExternalError(
      "updateCuratedProblemNote",
      "作成した問題のメモを更新できなかった",
      extractPgErrorCode(error) ?? "unknown",
    );
    return { error: "errorSaveFailed" };
  }
  revalidatePath("/admin/curated-problems");
  return { success: true };
}
