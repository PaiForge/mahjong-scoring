/**
 * 問題の公開 URL を発行する API の契約
 * 問題公開URL発行APIの契約
 *
 * web とアプリの「共有」が、出している問題の短い URL（`/problems/<公開 ID>`）を
 * 得るために呼ぶ。本文は `PracticeProblemArchiveRequest` の JSON（出題した問題の
 * 保存と同じ形）、成功は 200 で `{ id }`。400 は不正な本文、401 は未ログイン、
 * 403 は BAN・Origin 不正、429 は上限、500 は保存の失敗。
 *
 * URL ではなく公開 ID だけを返す。言語の接頭辞（`/en`）と origin は呼び出し側が
 * 知っていて、サーバーが組むと言語を要求に載せる必要が出る。
 */
import { z } from "zod";

import { parseWithSchema } from "../../mobile-api-parse";
import { isProblemPublicId } from "../problem-permalink";

/** 問題の公開 URL を発行する web の API のパス（cookie 認証・Origin 検証） */
export const PROBLEM_PERMALINK_API_PATH = "/api/problems";

/** 問題の公開 URL を発行するアプリ向け API のパス（Bearer 認証） */
export const MOBILE_PROBLEM_PERMALINK_API_PATH = "/api/mobile/v1/problems";

const responseSchema = z.object({ id: z.string().refine(isProblemPublicId) });

/** 発行 API の成功の応答 */
export type ProblemPermalinkResponse = z.output<typeof responseSchema>;

/**
 * 発行の応答を検証する（形が違えば undefined）
 * 問題公開URL発行応答の検証
 *
 * @param body - 応答の JSON
 */
export function parseProblemPermalinkResponse(
  body: unknown,
): ProblemPermalinkResponse | undefined {
  return parseWithSchema(responseSchema, body);
}
