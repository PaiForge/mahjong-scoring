import { authorizeApiRequest } from "@/lib/api-auth";
import { jsonPrivate } from "@/lib/api-response";
import { enforceUserRateLimit } from "@/lib/rate-limit-ip";
import { readJsonBody } from "@/lib/request-body";
import {
  recordYakuAnswer,
  YAKU_ANSWER_BODY_MAX_BYTES,
} from "@/lib/yaku-answers/store";

/**
 * 役の解答の記録（web 向け。POST）
 * 役の解答記録API
 *
 * 本文は `YakuAnswerRecord` の JSON。記録の本体と方針は `lib/yaku-answers/store.ts`。
 * 入口の順序は出題した問題の保存（`/api/practice-problems`）と同じ:
 *
 * 1. `authorizeApiRequest`（Origin 不正・BAN は 403、IP の枠は 429）。**未ログインは
 *    401 にせず、何も保存しないまま 204 を返す。** 送信側はログイン状態を調べずに
 *    解答のたびに送るので、401 だと匿名の利用者のコンソールに通信エラーが残る
 * 2. アカウント単位の枠（429）
 * 3. 本文を実際の長さで上限まで読む
 * 4. 検証を通らなければ 400、DB の失敗は 500、記録できたら本文なしの 204
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await authorizeApiRequest(request, "recordYakuAnswer");
  if (!auth.ok) {
    return auth.response.status === 401 ? noContent() : auth.response;
  }
  if (enforceUserRateLimit(auth.user.id, "recordYakuAnswer")) {
    return jsonPrivate({ error: "rateLimited" }, { status: 429 });
  }
  const body = await readJsonBody(request, YAKU_ANSWER_BODY_MAX_BYTES);
  const result = await recordYakuAnswer(auth.user.id, body, "web");
  if (!result.ok) {
    return result.error === "invalid"
      ? jsonPrivate({ error: "invalidRequest" }, { status: 400 })
      : jsonPrivate({ error: "serverError" }, { status: 500 });
  }
  return noContent();
}

/** 本文なしの 204。閲覧者ごとの応答なので共有キャッシュに乗せない */
function noContent(): Response {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
