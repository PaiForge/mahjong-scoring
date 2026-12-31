import "server-only";
import { tableFormatOf } from "@mahjong-scoring/core";
import { and, eq } from "drizzle-orm";
import { db, challengeAttempts, type TransactionClient } from "../db";
import { isExamMenuType } from "@mahjong-scoring/features/practice-menu-types";
import { getUserRankSlugs } from "../db/rank-queries";
import { evaluateExamEligibility } from "@mahjong-scoring/features/ranks/exam-eligibility";
import { gradeExamRun } from "../db/rank-evaluation";
import { saveChallengeResult } from "../db/save-challenge-result";
import { recordActivityDay } from "../activity-days/record";
import { logExternalError } from "../log-error";
import { lockAccountForWrite } from "../users/account-write-lock";
import type {
  ChallengeOutcome,
  ChallengeState,
} from "@mahjong-scoring/features/challenge/types";
import { decideChallengeAnswer } from "./answer-decision";
import {
  attemptEntry,
  attemptStatus,
  finishResult,
  isAttemptId,
  parseBeginRequest,
  resumableEntry,
  withUpgradedVariant,
} from "./attempt-views";
import {
  askedChallengeQuestions,
  generateChallengeQuestion,
} from "./questions";
import {
  canPauseChallenge,
  challengeRemainingMs,
  finishedChallengeTime,
  isPlausibleFinish,
  pausedChallenge,
  resumedChallenge,
  startedChallenge,
} from "./transitions";
/** 本人の挑戦行を更新用にロックして読む。他人の id では見つからない扱いになる。 */
async function lockOwnAttempt(
  tx: TransactionClient,
  userId: string,
  id: string,
) {
  const [row] = await tx
    .select()
    .from(challengeAttempts)
    .where(
      and(eq(challengeAttempts.id, id), eq(challengeAttempts.userId, userId)),
    )
    .for("update");
  return row && withUpgradedVariant(row);
}
/** 開始の要求のうち省略できる項目 */
export interface BeginAttemptOptions {
  /**
   * 呼び出し側が決めた挑戦 ID（UUID）。渡すと開始が冪等になる: 同じ ID の
   * 再送には、作り直さずに既存の挑戦を返す。応答が通信で失われたアプリが、
   * 挑戦を 2 つ作らずに同じ挑戦へ戻るため。他人の行と ID がぶつかった
   * （推測で送られた）ときは開始しない。省略すると DB が ID を決める（web はこちら）
   */
  readonly requestedId?: unknown;
  /**
   * 対局の形式の URL トークン（`sanma-tenhou` 等）。省略は四麻。読めない値・
   * 三麻に対応していない練習では開始しない（`parseBeginRequest`）
   */
  readonly table?: unknown;
  /**
   * 時計。受験資格を確かめ出題を作った後に読むので、時刻ではなく関数で受ける
   */
  readonly clock?: () => number;
}

/**
 * 認証済み本人の挑戦を開始する。出題と条件をDBに固定する。
 * 新しく始めたら、その日の利用として記録する（`recordActivityDay`）。
 *
 * 省略できる項目（冪等にする挑戦 ID・対局の形式・時計）は {@link BeginAttemptOptions}。
 */
export async function beginAttempt(
  userId: string,
  menuType: unknown,
  variant: unknown,
  settings: unknown,
  options: BeginAttemptOptions = {},
) {
  const { requestedId, table, clock = Date.now } = options;
  const request = parseBeginRequest(
    menuType,
    variant,
    settings,
    requestedId,
    table,
  );
  if (!request) return undefined;
  const { id } = request;
  if (id !== undefined) {
    const existing = await readOwnAttempt(userId, id);
    if (existing) return resumableEntry(existing, request);
  }
  if (
    isExamMenuType(request.menuType) &&
    evaluateExamEligibility(request.menuType, await getUserRankSlugs(userId))
      ?.kind === "locked"
  )
    return undefined;
  const question = generateChallengeQuestion(request);
  if (!question) return undefined;
  const state = startedChallenge({ ...request, question }, clock());
  // 退会を受け付けた後には挑戦を作らない（受付と競合しても、ロックで直列になる）
  const row = await db.transaction(async (tx) => {
    if (!(await lockAccountForWrite(tx, userId))) return "deleting" as const;
    const [inserted] = await tx
      .insert(challengeAttempts)
      .values({ ...(id === undefined ? {} : { id }), userId, state })
      .onConflictDoNothing()
      .returning({ id: challengeAttempts.id });
    return inserted;
  });
  if (row === "deleting") return undefined;
  if (row) {
    recordActivityDay(userId, new Date(clock()));
    return attemptEntry(row.id, state);
  }
  // 同じ ID の並行した開始に先を越された。勝った側の挑戦を返す
  const raced = id === undefined ? undefined : await readOwnAttempt(userId, id);
  return raced ? resumableEntry(raced, request) : undefined;
}
/** 本人の挑戦行を読む（ロックしない）。他人の id では見つからない扱いになる。 */
async function readOwnAttempt(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(challengeAttempts)
    .where(
      and(eq(challengeAttempts.id, id), eq(challengeAttempts.userId, userId)),
    );
  return row && withUpgradedVariant(row);
}
/** 回答の要求のうち省略できる項目 */
export interface AnswerAttemptOptions {
  /**
   * 回答のリクエストを受け取った時刻。認証や行ロックの前に取ったものを渡す。
   * ここから応答を組むまでの処理時間は競技時間に数えない（{@link answeredChallenge}）。
   * 省略すると呼び出した時刻
   */
  readonly receivedAt?: number;
  /**
   * 時計。応答の起点（`respondedAt`）を UPDATE の直前に読むので、時刻ではなく
   * 関数で受ける
   */
  readonly clock?: () => number;
}

/**
 * 本人の行をロックし、一度だけ回答を受け付ける。正解開示と次問発行は受付後。
 *
 * 再送・差し替え・期限切れ・採点の規則は {@link decideChallengeAnswer}
 * （純粋）が持ち、ここはロックと、受け付けた状態の UPDATE だけを持つ。
 *
 * サーバー時計の起点（`respondedAt`）は UPDATE の直前に取る。起点を行に

 * 書くので、UPDATE と COMMIT の時間は起点より後に掛かり、固定の猶予
 * （`RESPONSE_GRACE_MS`）の中から消費される（実測値はそちらの TSDoc）。
 *
 * 省略できる項目（受け取った時刻・時計）は {@link AnswerAttemptOptions}。
 */
export async function answerAttempt(
  userId: string,
  id: unknown,
  sequence: unknown,
  answer: unknown,
  options: AnswerAttemptOptions = {},
) {
  const { receivedAt = Date.now(), clock = Date.now } = options;
  if (
    !isAttemptId(id) ||
    !Number.isInteger(sequence) ||
    typeof sequence !== "number"
  )
    return undefined;
  return db.transaction(async (tx) => {
    const row = await lockOwnAttempt(tx, userId, id);
    if (!row) return undefined;
    const decision = decideChallengeAnswer(
      row,
      sequence,
      answer,
      receivedAt,
      clock,
    );
    switch (decision.kind) {
      case "replay":
        return decision.response;
      case "rejected":
        return undefined;
      case "expired":
        return { expired: true as const };
      case "accepted":
        await tx
          .update(challengeAttempts)
          .set({ state: decision.state })
          .where(eq(challengeAttempts.id, id));
        return decision.response;
      default: {
        const exhaustive: never = decision;
        return exhaustive;
      }
    }
  });
}

/**
 * 一時停止・再開を受け付けた結果
 * 一時停止の結果
 *
 * 再開のときは、差し替えた今の問題（正解を伏せたもの）と問題番号を添える。
 * 画面は手元の問題を捨ててこれを出す。
 */
export type PauseAttemptResult =
  | { readonly paused: true }
  | ({ readonly paused: false } & Pick<
      ReturnType<typeof attemptEntry>,
      "sequence" | "question"
    >);

/**
 * 一時停止・再開もサーバー時計に記録する。受け付けなければ undefined
 *
 * 再開では出題中の問題を新しい問題へ差し替える（理由は `resumedChallenge`）。
 * 既に動いている挑戦への再開（応答が失われた再送）は、差し替え直さずに今の
 * 問題を返す。次の問題を作れなかったら再開させない（止まったまま。もう一度
 * 押せば作り直す）— 同じ問題のまま再開させると、止めて考える穴が戻る。
 *
 * @param clock - 時計。行を読んだ（ロックした）後に読むので、時刻ではなく
 *   関数で受ける。テストが制限時間の境界を指定するために差し替える
 */
export async function pauseAttempt(
  userId: string,
  id: unknown,
  paused: unknown,
  clock: () => number = Date.now,
): Promise<PauseAttemptResult | undefined> {
  if (!isAttemptId(id) || typeof paused !== "boolean") return undefined;
  return db.transaction(async (tx) => {
    const row = await lockOwnAttempt(tx, userId, id);
    const now = clock();
    if (!row || row.consumed || !canPauseChallenge(row.state, now))
      return undefined;
    const resumedEntry = (state: ChallengeState) => {
      const { sequence, question } = attemptEntry(id, state);
      return { paused: false as const, sequence, question };
    };
    if (row.state.paused === paused)
      return paused ? { paused } : resumedEntry(row.state);
    const state = paused
      ? pausedChallenge(row.state, true, now)
      : swappedOnResume(row.state, now);
    if (!state) return undefined;
    await tx
      .update(challengeAttempts)
      .set({ state })
      .where(eq(challengeAttempts.id, id));
    return paused ? { paused } : resumedEntry(state);
  });
}

/**
 * 再開した状態（新しい問題へ差し替え済み）。次の問題を作れなければ undefined
 *
 * 差し替えで捨てる問題も出題履歴に積む（同じ問題を続けて出さない出題で、
 * 止めている間に考えた問題がすぐ戻ってこないように）。
 */
function swappedOnResume(
  state: ChallengeState,
  now: number,
): ChallengeState | undefined {
  const askedQuestions = askedChallengeQuestions(state);
  const next = generateChallengeQuestion(state, askedQuestions);
  if (!next) return undefined;
  return {
    ...resumedChallenge(state, next, now),
    ...(askedQuestions && { askedQuestions }),
  };
}
/**
 * 結果を確定する。クライアントの点数・種別・時間は一切受け取らない。
 *
 * 確定済みの挑戦への再送には、記録し直さずに確定したときの結果を返す。
 * 成功の応答が通信で失われたクライアントが、結果を取り直せるようにするため。
 *
 * @param clock - 時計。行を読んだ（ロックした）後に読むので、時刻ではなく
 *   関数で受ける。テストが制限時間の境界を指定するために差し替える
 */
export async function finishAttempt(
  userId: string,
  id: unknown,
  exam: boolean,
  clock: () => number = Date.now,
) {
  if (!isAttemptId(id)) return undefined;
  return db.transaction(async (tx) => {
    // 成績・EXP・段級位を書く。退会を受け付けた後には書かない
    if (!(await lockAccountForWrite(tx, userId))) return undefined;
    const row = await lockOwnAttempt(tx, userId, id);
    const now = clock();
    if (!row || isExamMenuType(row.state.menuType) !== exam) return undefined;
    if (row.consumed)
      return row.state.outcome
        ? finishResult(row.state, row.state.outcome)
        : undefined;
    const state = row.state;
    const timeTaken = finishedChallengeTime(state, now);
    if (timeTaken === undefined) return undefined;
    const outcome = await recordOutcome(userId, state, timeTaken, tx, now);
    await tx
      .update(challengeAttempts)
      .set({ consumed: true, state: { ...state, outcome } })
      .where(eq(challengeAttempts.id, id));
    return finishResult(state, outcome);
  });
}

/**
 * 確定した挑戦を記録し、その結果を返す（記録は呼び出し元のトランザクションで行う）。
 *
 * ルール上あり得ない成績（{@link isPlausibleFinish}）は記録せずに確定する:
 * 練習は成績を残さず、昇級試験は段級位を付けない。確定はさせるので、同じ挑戦を
 * 送り直しても記録されない。遷移の規則の穴でしか起きないのでログに残す。
 */
async function recordOutcome(
  userId: string,
  state: ChallengeState,
  timeTaken: number,
  tx: TransactionClient,
  now: number,
): Promise<ChallengeOutcome> {
  const exam = isExamMenuType(state.menuType);
  if (!isPlausibleFinish(state, timeTaken)) {
    logExternalError(
      "finishAttempt",
      "あり得ない成績を記録しなかった",
      `user=${userId} menu=${state.menuType} score=${state.score} incorrect=${state.incorrectAnswers} time=${timeTaken}`,
    );
    return exam ? { kind: "graded", grantedRanks: [] } : { kind: "unrecorded" };
  }
  if (exam)
    return {
      kind: "graded",
      grantedRanks: await gradeExamRun(
        userId,
        { menuType: state.menuType, score: state.score },
        tx,
      ),
    };
  // 1 問も答えていない挑戦は記録しない。問題番号は再開の差し替えでも進むので、
  // 答えた数で見る
  if (state.score + state.incorrectAnswers === 0) return { kind: "unrecorded" };
  const { challengeResultId } = await saveChallengeResult(
    {
      userId,
      menuType: state.menuType,
      leaderboardKey: state.variant,
      tableFormat: tableFormatOf(state.sanma),
      score: state.score,
      incorrectAnswers: state.incorrectAnswers,
      timeTaken,
    },
    tx,
    new Date(now),
  );
  return { kind: "recorded", challengeResultId };
}

/**
 * 本人の挑戦の今の状態。通信が切れた・アプリが落ちたクライアントが、
 * 手元の状態を捨ててサーバーに合わせ直すために読む。
 *
 * 今の問題は正解を伏せて返す。確定済みなら確定の結果も返す（結果画面へ進める）。
 * 時計はサーバーの値だけを返し、クライアントの申告で巻き戻さない。
 *
 * @param clock - 時計。行を読んだ（ロックした）後に読むので、時刻ではなく
 *   関数で受ける。テストが制限時間の境界を指定するために差し替える
 */
export async function readAttemptStatus(
  userId: string,
  id: unknown,
  clock: () => number = Date.now,
) {
  if (!isAttemptId(id)) return undefined;
  const row = await readOwnAttempt(userId, id);
  if (!row) return undefined;
  return attemptStatus(row, clock());
}

/**
 * 時間切れ後に未回答問題を開示する。期限までは残り時間だけを返す。
 *
 * @param clock - 時計。行を読んだ（ロックした）後に読むので、時刻ではなく
 *   関数で受ける。テストが制限時間の境界を指定するために差し替える
 */
export async function revealExpiredAttempt(
  userId: string,
  id: unknown,
  clock: () => number = Date.now,
) {
  if (!isAttemptId(id)) return undefined;
  const row = await readOwnAttempt(userId, id);
  if (!row || row.consumed || row.state.paused) return undefined;
  const remainingMs = challengeRemainingMs(row.state, clock());
  return remainingMs > 0 ? { remainingMs } : { question: row.state.question };
}
