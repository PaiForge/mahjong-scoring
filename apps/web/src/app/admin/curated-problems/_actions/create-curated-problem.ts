"use server";

import { parseProblemDraft } from "@mahjong-scoring/core";
import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-types";
import { extractPgErrorCode } from "@/lib/db/extract-pg-error-code";
import { logExternalError } from "@/lib/log-error";

import { requireAdminActor } from "../../_lib/auth";
import { curatedProblemInputSchema } from "../_lib/input";
import { createCuratedProblem as saveCuratedProblem } from "../_lib/store";

/** 問題の作成の失敗理由 */
export type CreateCuratedProblemError =
  | "unauthorized"
  | "errorInvalidInput"
  | "errorInvalidProblem"
  | "errorSaveFailed";

/**
 * 手で入力した盤面を保存し、作成した問題の一覧に足す
 * 問題作成
 *
 * フォームは同じ検証（core の `parseProblemDraft`）を通った下書きしか送らないが、
 * クライアントの検証は信頼しないので、ここでもう一度通す。盤面として受け付けない
 * 理由は `errorInvalidProblem` にまとめる（理由の内訳はフォームのプレビューが出す）。
 *
 * 同じ盤面が既に一覧にあれば成功として返し、`created: false` で知らせる。
 *
 * @param input - 下書きとメモ（未検証）
 */
export async function createCuratedProblem(
  input: unknown,
): Promise<
  ActionResult<CreateCuratedProblemError, { id: string; created: boolean }>
> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;

  const parsed = curatedProblemInputSchema.safeParse(input);
  if (!parsed.success) return { error: "errorInvalidInput" };
  const request = parseProblemDraft(parsed.data.draft);
  if (request.isErr()) return { error: "errorInvalidProblem" };

  try {
    const saved = await saveCuratedProblem(
      request.value,
      parsed.data.note,
      admin,
    );
    revalidatePath("/admin/curated-problems");
    return { success: true, ...saved };
  } catch (error) {
    // 例外をそのまま記録しない。Drizzle の失敗のメッセージは SQL のパラメータ
    // （盤面の JSON とメモ）を含むので、PostgreSQL のエラーコードだけを残す
    logExternalError(
      "createCuratedProblem",
      "作成した問題を保存できなかった",
      extractPgErrorCode(error) ?? "unknown",
    );
    return { error: "errorSaveFailed" };
  }
}
