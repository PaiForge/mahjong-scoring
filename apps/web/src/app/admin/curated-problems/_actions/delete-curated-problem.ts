"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-types";
import { extractPgErrorCode } from "@/lib/db/extract-pg-error-code";
import { logExternalError } from "@/lib/log-error";

import { requireAdminActor } from "../../_lib/auth";
import { isUuidShape } from "../../_lib/uuid";
import { deleteCuratedProblem as removeCuratedProblem } from "../_lib/store";

/** 一覧から外す操作の失敗理由 */
export type DeleteCuratedProblemError =
  "unauthorized" | "errorNotFound" | "errorDeleteFailed";

/**
 * 作成した問題を一覧から外す
 * 作成した問題の削除
 *
 * 消えるのは一覧の行とメモだけで、盤面と公開 URL は残る（`_lib/store.ts`）。
 *
 * @param id - 作成した問題の id（未検証）
 */
export async function deleteCuratedProblem(
  id: unknown,
): Promise<ActionResult<DeleteCuratedProblemError>> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;

  // uuid の形でない ID を uuid 列と比べると Postgres が投げる
  if (!isUuidShape(id)) return { error: "errorNotFound" };

  try {
    const deleted = await removeCuratedProblem(id, admin);
    if (!deleted) return { error: "errorNotFound" };
  } catch (error) {
    logExternalError(
      "deleteCuratedProblem",
      "作成した問題を一覧から外せなかった",
      extractPgErrorCode(error) ?? "unknown",
    );
    return { error: "errorDeleteFailed" };
  }
  revalidatePath("/admin/curated-problems");
  return { success: true };
}
