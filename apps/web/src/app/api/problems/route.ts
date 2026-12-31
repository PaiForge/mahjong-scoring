import type { ProblemPermalinkResponse } from "@mahjong-scoring/features/practice/problem-share/mobile-api";

import { authorizeApiRequest } from "@/lib/api-auth";
import { jsonPrivate } from "@/lib/api-response";
import { PRACTICE_PROBLEM_ARCHIVE_BODY_MAX_BYTES } from "@/lib/practice-problems/archive";
import { issueProblemPermalink } from "@/lib/practice-problems/permalink";
import { enforceUserRateLimit } from "@/lib/rate-limit-ip";
import { readJsonBody } from "@/lib/request-body";

/**
 * 問題の公開 URL の発行（web 向け。POST）
 * 問題公開URL発行API
 *
 * 本文は `PracticeProblemArchiveRequest` の JSON（出題した問題の保存と同じ形）。
 * 応答は公開 ID（`{ id }`）で、URL は `problemHref(id)` で作る。発行の本体と方針は
 * `lib/practice-problems/permalink.ts`。ここは入口の順序と応答の形だけを持つ:
 *
 * 1. `authorizeApiRequest`（Origin 不正・BAN は 403、IP の枠は 429、未ログインは 401）。
 *    cookie で認証するので Origin の検証を外さない
 * 2. アカウント単位の枠（429）。IP の枠だけだと、回線を変えれば 1 アカウントで
 *    枠を増やせる
 * 3. 本文を実際の長さで上限まで読む（超過・JSON でなければ 400）
 * 4. 検証を通らなければ 400、DB の失敗は 500、発行できたら（新しく保存しても、既に
 *    ある行でも）200
 *
 * @design 未ログインは 401 のまま返す
 * 出題した問題の保存（`/api/practice-problems`）は未ログインを 204 で受け流すが、
 * あちらは出題のたびに裏で飛ぶ要求だから。発行は人の操作で、黙って捨てると、URL が
 * 得られない理由が利用者に分からない。
 *
 * @design 停止スイッチ（`PRACTICE_PROBLEM_ARCHIVE_DISABLED`）を見ない
 * 出題ごとの収集を止めるためのもので、人の操作 1 回の発行は止めない。
 *
 * 応答の形の契約は features の `practice/problem-share/mobile-api.ts`。アプリ向けの
 * 入口（`POST /api/mobile/v1/problems`）も同じ形を返す。
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await authorizeApiRequest(request, "issueProblemPermalink");
  if (!auth.ok) return auth.response;
  if (enforceUserRateLimit(auth.user.id, "issueProblemPermalink")) {
    return jsonPrivate({ error: "rateLimited" }, { status: 429 });
  }

  const body = await readJsonBody(
    request,
    PRACTICE_PROBLEM_ARCHIVE_BODY_MAX_BYTES,
  );
  const result = await issueProblemPermalink(body, "web");
  if (!result.ok) {
    return result.error === "invalid"
      ? jsonPrivate({ error: "invalidRequest" }, { status: 400 })
      : jsonPrivate({ error: "serverError" }, { status: 500 });
  }
  return jsonPrivate<ProblemPermalinkResponse>({ id: result.publicId });
}
