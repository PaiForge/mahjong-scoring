import "server-only";

import type { NextResponse } from "next/server";
import { z } from "zod";

import type { TableFormat } from "@mahjong-scoring/core";
import type {
  MobileAnswerChallengeRequest,
  MobileAnswerChallengeResponse,
  MobileBeginChallengeRequest,
  MobileBeginChallengeResponse,
  MobileChallengeErrorCode,
  MobileChallengeStatus,
  MobileFinishChallengeResponse,
  MobilePauseChallengeRequest,
  MobileUnansweredResponse,
} from "@mahjong-scoring/features/challenge/mobile-api";
import { challengeSettingsSchema } from "@mahjong-scoring/features/challenge/settings-schema";
import {
  isExamMenuType,
  isPracticeMenuType,
  type PracticeMenuType,
} from "@mahjong-scoring/features/practice-menu-types";
import { tableTokenOf } from "@mahjong-scoring/features/practice/score/table-param";
import { evaluateExamEligibility } from "@mahjong-scoring/features/ranks/exam-eligibility";
import { rankRequiringMenu } from "@mahjong-scoring/features/ranks/registry";

import {
  answerAttempt,
  beginAttempt,
  finishAttempt,
  pauseAttempt,
  readAttemptStatus,
  revealExpiredAttempt,
} from "../challenge/attempts";
import { isAttemptId } from "../challenge/attempt-views";
import { deriveRecordView } from "@/app/[locale]/(user)/(public)/practice/_lib/derive-record-view";

import { getUserRankSlugs } from "../db/rank-queries";
import { getExpInfoByChallengeResultId } from "../db/save-exp";
import { getScoreComparison } from "../db/score-comparison-queries";
import { logExternalError } from "../log-error";

import { authorizeMobileRequest } from "./auth";
import { parseMobileBody } from "./request";
import {
  mobileInvalidRequest,
  mobileJson,
  mobileServerError,
} from "./response";

/** 回答の本文の上限。回答は選んだ符・翻・点数や役の一覧で、数百バイトに収まる */
const ANSWER_BODY_MAX_BYTES = 8 * 1024;
/** 回答以外の本文の上限 */
const SMALL_BODY_MAX_BYTES = 1024;

const beginSchema: z.ZodType<MobileBeginChallengeRequest> = z.object({
  id: z.string().uuid(),
  menuType: z.string(),
  variant: z.string(),
  settings: challengeSettingsSchema,
  table: z.string().optional(),
});
const answerSchema: z.ZodType<MobileAnswerChallengeRequest> = z.object({
  sequence: z.number().int().nonnegative(),
  answer: z.unknown(),
});
const pauseSchema: z.ZodType<MobilePauseChallengeRequest> = z.object({
  paused: z.boolean(),
});
/** チャレンジ固有の失敗の応答 */
function challengeError(
  error: MobileChallengeErrorCode,
  status: number,
): NextResponse {
  return mobileJson({ error }, { status });
}

/**
 * 処理が受け付けなかった理由を、行があるかどうかで分ける
 *
 * `attempts.ts` の各処理は受け付けなかった理由を返さない（web は理由を
 * 問わず「接続エラー」にする）。アプリは「自分のチャレンジが無い（作り直す）」
 * と「あるが今の状態では受け付けない（状態を取り直して合わせる）」を
 * 区別したいので、ここで行を読み直して分ける。
 */
async function rejectionOf(
  userId: string,
  attemptId: string,
  whenExists: MobileChallengeErrorCode,
): Promise<NextResponse> {
  const status = await readAttemptStatus(userId, attemptId);
  return status
    ? challengeError(whenExists, 409)
    : challengeError("invalidChallenge", 404);
}

/**
 * 記録付きのチャレンジを始める（アプリ向け）
 * チャレンジ開始API（アプリ向け）
 *
 * ID はアプリが決める。同じ ID・同じ中身の再送には作り直さずに同じ
 * チャレンジを返し、中身が違えば 409 `conflict`。昇級試験も同じ入口で
 * 始める。受験資格（級の順序）は `beginAttempt` が検査し、資格が無ければ
 * 403 `examLocked`（web の play ページの受験ガードに当たる）。昇級試験の
 * 応答には合格ライン（`goalCount`）を添える（`MobileBeginChallengeResponse`）。
 */
export async function handleBeginChallenge(
  request: Request,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "beginChallenge");
  if (!auth.ok) return auth.response;
  const body = await parseMobileBody(
    request,
    beginSchema,
    SMALL_BODY_MAX_BYTES,
  );
  if (!body.ok) return body.response;
  const { id, menuType, variant, settings, table } = body.data;
  if (!isPracticeMenuType(menuType))
    return challengeError("invalidChallenge", 422);
  try {
    const attempt = await beginAttempt(
      auth.user.id,
      menuType,
      variant,
      settings,
      { requestedId: id, table },
    );
    if (attempt) {
      // 終了の判定（`finishedChallengeTime`）が読むのと同じ合格ライン
      const goalCount = rankRequiringMenu(menuType)?.requirement.minScore;
      return mobileJson<MobileBeginChallengeResponse>(
        goalCount === undefined ? attempt : { ...attempt, goalCount },
      );
    }
    // 同じ ID の行があるのに返らなかった = 違う中身・確定済み
    if (await readAttemptStatus(auth.user.id, id))
      return challengeError("conflict", 409);
    // 始められなかった理由が受験資格かどうかは、失敗したときだけ読み直す
    if (
      isExamMenuType(menuType) &&
      evaluateExamEligibility(menuType, await getUserRankSlugs(auth.user.id))
        ?.kind === "locked"
    )
      return challengeError("examLocked", 403);
    return challengeError("invalidChallenge", 422);
  } catch (error) {
    return mobileServerError(
      "POST /api/mobile/v1/challenges",
      "処理に失敗",
      error,
    );
  }
}

/**
 * 回答を受け付ける（アプリ向け）
 * 回答API（アプリ向け）
 *
 * 受け取った時刻は認証より前に取る。認証と採点に掛かる時間を競技時間に
 * 数えないため（web の `answerChallenge` と同じ）。直前の問題への同じ
 * 回答の再送には、採点し直さずに同じ応答を返す。
 */
export async function handleAnswerChallenge(
  request: Request,
  attemptId: string,
): Promise<NextResponse> {
  const receivedAt = Date.now();
  const auth = await authorizeMobileRequest(request, "answerChallenge");
  if (!auth.ok) return auth.response;
  const body = await parseMobileBody(
    request,
    answerSchema,
    ANSWER_BODY_MAX_BYTES,
  );
  if (!body.ok) return body.response;
  if (!isAttemptId(attemptId)) return mobileInvalidRequest();
  try {
    const result = await answerAttempt(
      auth.user.id,
      attemptId,
      body.data.sequence,
      body.data.answer,
      { receivedAt },
    );
    if (result) return mobileJson<MobileAnswerChallengeResponse>(result);
    return await rejectionOf(auth.user.id, attemptId, "conflict");
  } catch (error) {
    return mobileServerError(
      "POST /api/mobile/v1/challenges/[id]/answers",
      "処理に失敗",
      error,
    );
  }
}

/**
 * 一時停止・再開をサーバーの時計に記録する（アプリ向け）
 * 一時停止API（アプリ向け）
 *
 * 届かなくてもアプリの画面は止める。届かなかった間もサーバーの時計は進み、
 * 再開時に状態を取り直して合わせる。
 *
 * 再開では出題中の問題が差し替わり、問題番号が進む（`resumedChallenge`）。
 * 応答には載せない — アプリは再開のたびに状態の API を読み直し、番号が
 * 変わっていれば問題を入れ替える（ストアに出ている版もその作り）。
 */
export async function handlePauseChallenge(
  request: Request,
  attemptId: string,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "pauseChallenge");
  if (!auth.ok) return auth.response;
  const body = await parseMobileBody(
    request,
    pauseSchema,
    SMALL_BODY_MAX_BYTES,
  );
  if (!body.ok) return body.response;
  if (!isAttemptId(attemptId)) return mobileInvalidRequest();
  try {
    if (await pauseAttempt(auth.user.id, attemptId, body.data.paused))
      return mobileJson({ success: true });
    return await rejectionOf(auth.user.id, attemptId, "conflict");
  } catch (error) {
    return mobileServerError(
      "POST /api/mobile/v1/challenges/[id]/pause",
      "処理に失敗",
      error,
    );
  }
}

/**
 * チャレンジの今の状態を返す（アプリ向け）
 * チャレンジ状態API（アプリ向け）
 *
 * 通信が切れた・裏から戻った・アプリが落ちたアプリが、手元の状態を捨てて
 * サーバーに合わせ直すために読む。今の問題の正解は返さない。
 */
export async function handleReadChallenge(
  request: Request,
  attemptId: string,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "readChallenge");
  if (!auth.ok) return auth.response;
  if (!isAttemptId(attemptId)) return mobileInvalidRequest();
  try {
    const status = await readAttemptStatus(auth.user.id, attemptId);
    if (!status) return challengeError("invalidChallenge", 404);
    const table = tableTokenOf(status.sanma);
    return mobileJson<MobileChallengeStatus>({
      id: status.id,
      sequence: status.sequence,
      question: status.question,
      menuType: status.menuType,
      variant: status.variant,
      settings: status.settings,
      ...(table === undefined ? {} : { table }),
      score: status.score,
      incorrectAnswers: status.incorrectAnswers,
      elapsedMs: status.elapsedMs,
      remainingMs: status.remainingMs,
      paused: status.paused,
      finished: status.finished,
    });
  } catch (error) {
    return mobileServerError(
      "GET /api/mobile/v1/challenges/[id]",
      "処理に失敗",
      error,
    );
  }
}

/**
 * 時間切れのときに出ていた問題を返す（アプリ向け）
 * 時間切れ問題API（アプリ向け）
 *
 * 期限前は残り時間だけを返す（早く終わらせて問題を見る経路を作らない）。
 */
export async function handleReadUnanswered(
  request: Request,
  attemptId: string,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "readChallenge");
  if (!auth.ok) return auth.response;
  if (!isAttemptId(attemptId)) return mobileInvalidRequest();
  try {
    const result = await revealExpiredAttempt(auth.user.id, attemptId);
    if (result) return mobileJson<MobileUnansweredResponse>(result);
    return await rejectionOf(auth.user.id, attemptId, "conflict");
  } catch (error) {
    return mobileServerError(
      "GET /api/mobile/v1/challenges/[id]/unanswered",
      "処理に失敗",
      error,
    );
  }
}

/**
 * チャレンジを確定し、成績を記録する（アプリ向け）
 * チャレンジ確定API（アプリ向け）
 *
 * 成績はサーバーの状態からだけ作る（web の `savePracticeResult` と同じ）。
 * 確定済みへの再送には同じ ID を返す。付いた経験値と、同じ土俵の過去の
 * 自分の記録との比較（「今回 / 前回 / これまでのベスト」）も添える。どちらも
 * web の結果ページと同じく成績の ID から引く（`getExpInfoByChallengeResultId` /
 * `getScoreComparison` → `deriveRecordView`）。比較は今回より後の記録を
 * 混ぜないので、再送でも同じ値になる。まだ終わっていなければ 409
 * `notFinished`、1 問も答えずに終わった（記録が無い）なら 422。
 *
 * 昇級試験は成績を記録せず、合否を判定して付与した段級位を返す（web の
 * `submitExamResult` と同じ `finishAttempt(…, true)`）。どちらの確定かは
 * まず練習として確定を試み、受け付けなかったときに行の種別を見て決める —
 * 練習の確定に読み直しの往復を足さないため。
 */
export async function handleFinishChallenge(
  request: Request,
  attemptId: string,
): Promise<NextResponse> {
  const auth = await authorizeMobileRequest(request, "finishChallenge");
  if (!auth.ok) return auth.response;
  if (!isAttemptId(attemptId)) return mobileInvalidRequest();
  try {
    const result = await finishAttempt(auth.user.id, attemptId, false);
    if (result && "challengeResultId" in result) {
      const [exp, comparison] = await Promise.all([
        readExp(auth.user.id, result.challengeResultId),
        readComparison(auth.user.id, result),
      ]);
      return mobileJson<MobileFinishChallengeResponse>({
        challengeResultId: result.challengeResultId,
        ...(exp ? { exp } : {}),
        ...(comparison ? { comparison } : {}),
      });
    }
    const status = await readAttemptStatus(auth.user.id, attemptId);
    if (!status) return challengeError("invalidChallenge", 404);
    if (isExamMenuType(status.menuType)) {
      const graded = await finishAttempt(auth.user.id, attemptId, true);
      if (graded && "grantedRanks" in graded)
        return mobileJson<MobileFinishChallengeResponse>({
          grantedRanks: graded.grantedRanks,
        });
      return challengeError("notFinished", 409);
    }
    return status.finished
      ? challengeError("invalidChallenge", 422)
      : challengeError("notFinished", 409);
  } catch (error) {
    return mobileServerError(
      "POST /api/mobile/v1/challenges/[id]/finish",
      "処理に失敗",
      error,
    );
  }
}

/**
 * 今回の成績を同じ土俵の過去の自分の記録と比べる。読めなければ undefined
 *
 * 経験値（{@link readExp}）と同じく、ここで失敗しても確定を失敗にしない。
 * 比較の無い応答はアプリが「過去の記録を読み込めませんでした」と断る
 * （web の結果ページが比較の取得に失敗したときと同じ）。
 */
async function readComparison(
  userId: string,
  result: {
    readonly challengeResultId: string;
    readonly menuType: PracticeMenuType;
    readonly variant: string;
    readonly tableFormat: TableFormat;
  },
) {
  try {
    return deriveRecordView(
      await getScoreComparison(
        userId,
        result.menuType,
        result.variant,
        result.tableFormat,
        result.challengeResultId,
      ),
    );
  } catch (error) {
    logExternalError(
      "POST /api/mobile/v1/challenges/[id]/finish",
      "過去の記録との比較の読み込みに失敗",
      error,
    );
    return undefined;
  }
}

/**
 * 成績に付いた経験値を読む。読めなければ undefined
 *
 * 成績の記録はもう済んでいるので、ここで失敗しても確定を失敗にしない
 * （500 を返すとアプリが記録できなかったと受け取り、送り直しを待たせる）。
 */
async function readExp(userId: string, challengeResultId: string) {
  try {
    return await getExpInfoByChallengeResultId(userId, challengeResultId);
  } catch (error) {
    logExternalError(
      "POST /api/mobile/v1/challenges/[id]/finish",
      "経験値の読み込みに失敗",
      error,
    );
    return undefined;
  }
}
