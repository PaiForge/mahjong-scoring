import "server-only";

import type { ProblemPermalinkResponse } from "@mahjong-scoring/features/practice/problem-share/mobile-api";

import { PRACTICE_PROBLEM_ARCHIVE_BODY_MAX_BYTES } from "../practice-problems/archive";
import { issueProblemPermalink } from "../practice-problems/permalink";
import { readJsonBody } from "../request-body";

import { authorizeMobileRequest } from "./auth";
import { mobilePlatformOf } from "./platform";
import {
  mobileInvalidRequest,
  mobileJson,
  mobileServerErrorLogged,
} from "./response";

/**
 * 問題の公開 URL を発行する（アプリ向け）
 * 問題公開URL発行API（アプリ向け）
 *
 * web の `POST /api/problems` と同じ本体（`issueProblemPermalink`）を呼び、同じ形
 * （`{ id }`。契約は features の `practice/problem-share/mobile-api.ts`）で返す。
 * 入口の順序は出題した問題の保存（`handleArchivePracticeProblem`）と同じで、違いは
 * 2 つ: 回数の枠が `issueProblemPermalink`（web の入口と共通）であることと、停止
 * スイッチを見ないこと（人の操作 1 回の発行は止めない）。
 *
 * ユーザー名を決める前でも発行する（盤面は利用者に紐づけない）。
 */
export async function handleIssueProblemPermalink(
  request: Request,
): Promise<Response> {
  const auth = await authorizeMobileRequest(request, "issueProblemPermalink");
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(
    request,
    PRACTICE_PROBLEM_ARCHIVE_BODY_MAX_BYTES,
  );
  const result = await issueProblemPermalink(body, mobilePlatformOf(request));
  if (!result.ok) {
    return result.error === "invalid"
      ? mobileInvalidRequest()
      : mobileServerErrorLogged();
  }
  return mobileJson<ProblemPermalinkResponse>({ id: result.publicId });
}
