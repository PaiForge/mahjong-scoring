import type { TableFormat } from "@mahjong-scoring/core";
import {
  MOBILE_DAILY_PROBLEM_ANSWER_API_PATH,
  isMobileDailyProblemErrorCode,
  mobileDailyProblemApiPath,
  parseMobileDailyProblemAnswerResponse,
  parseMobileDailyProblemResponse,
  type MobileDailyProblemAnswerRequest,
  type MobileDailyProblemAnswerResponse,
  type MobileDailyProblemErrorCode,
  type MobileDailyProblemResponse,
} from "@mahjong-scoring/features/daily-problem/mobile-api";

import type { DailyAnswerPending } from "@mahjong-scoring/features/daily-problem/use-answer-record";

import type { ApiFailure } from "../auth/api-client";
import {
  domainFailureOf,
  readMobileApi,
  requestMobileApi,
  type MobileApiResult,
  type MobileApiValue,
} from "../auth/request-mobile-api";

/**
 * 本日の問題の API（アプリ側の呼び出し）
 * 本日の問題API
 *
 * 入口は 2 つで、どちらも Bearer 認証（ログイン中だけ呼ぶ）。
 *
 * - GET `/api/mobile/v1/daily-problem` — 今日（JST）の問題の盤面と自分の解答。
 *   今日は問題が無い日も成功（`problem: null`）
 * - POST `/api/mobile/v1/daily-problem/answer` — 自分の解答を記録する
 *
 * 四麻と三麻は別々の 1 問で、どちらかを `tableFormat` で選ぶ。四麻では何も付けない
 * （三麻を知らない版のサーバーにも、これまでどおりの要求を送る）。
 *
 * どちらも返すのは自分の解答だけで、他の利用者の情報（正解率・解答者数等）は
 * 返さない — アプリには他の利用者を見せる画面を持ち込まない。正解も返らない
 * （盤面を端末のルール設定で組み立て、その場で採点して答え合わせを出し、正誤と
 * 解答の詳細を送る。統計用の判定はサーバーが付けるが、応答には載らない）。
 * 応答は契約（features の `daily-problem/mobile-api.ts`）の parse を通し、
 * 形が違えば `unknown` にする。
 */

/**
 * 本日の問題の API の失敗
 *
 * `staleDay` は日をまたいだ・今日の問題が無い・停止中（409）。`unsupportedDetail` /
 * `invalidDetail` は詳細を保存できなかった（422。前者は同じ内容を送り直せる）。
 * `serverError` はサーバー側の一時的な失敗（500）。
 */
export type DailyProblemApiFailure =
  ApiFailure | MobileDailyProblemErrorCode | "serverError";

/**
 * どの本日の問題か（日付と対局の形式）
 * 本日の問題の指定
 */
interface DailyProblemTarget {
  readonly day: string;
  readonly tableFormat: TableFormat;
}

/** 失敗の応答を、本日の問題に固有の理由・サーバーの失敗・共通の理由に丸める */
function dailyProblemFailureOf(
  response: Response,
): Promise<DailyProblemApiFailure> {
  return domainFailureOf(response, isMobileDailyProblemErrorCode);
}

/**
 * 今日の問題と自分の解答を読む
 * 本日の問題取得
 *
 * `useFocusRead` にそのまま渡せる `T | { error }` の形で返す。読んでいる間に
 * 別のユーザーへ切り替わったら送らない（`asUser`）。頼んだ形式と違う盤面が返ったら
 * 「今日は問題が無い」になる（`parseMobileDailyProblemResponse`）。
 */
export function fetchDailyProblem(
  userId: string,
  tableFormat: TableFormat,
): Promise<MobileApiValue<MobileDailyProblemResponse, DailyProblemApiFailure>> {
  return readMobileApi(
    mobileDailyProblemApiPath(tableFormat),
    { asUser: userId },
    (body) => parseMobileDailyProblemResponse(body, tableFormat),
    dailyProblemFailureOf,
  );
}

/**
 * 今日の問題の解答を記録する
 * 本日の問題解答送信
 *
 * サーバーは最初の解答だけを残し、2 回目以降は記録を変えずに最初の解答を
 * 返す。`day` は読んだときの応答の `day` で、日をまたいでから送ると `staleDay`
 * で弾かれる（前日の問題を今日の解答として残さない）。
 *
 * @param userId - 送る名義。ログインが別のユーザーに替わっていれば送らない
 * @param target - 読んだ問題の日付（JST の `YYYY-MM-DD`）と対局の形式
 * @param answer - 端末で採点した正誤と、解答した瞬間に組み立てた詳細。詳細を
 *   持たないのは、詳細を送らない版が端末に預けた旧形式の解答だけ
 */
export async function sendDailyProblemAnswer(
  userId: string,
  { day, tableFormat }: DailyProblemTarget,
  answer: DailyAnswerPending,
): Promise<
  MobileApiResult<MobileDailyProblemAnswerResponse, DailyProblemApiFailure>
> {
  const body: MobileDailyProblemAnswerRequest = {
    day,
    ...(tableFormat === "yonma" ? {} : { tableFormat }),
    isCorrect: answer.isCorrect,
    ...(answer.detail === undefined ? {} : { detail: answer.detail }),
  };
  const result = await requestMobileApi(
    MOBILE_DAILY_PROBLEM_ANSWER_API_PATH,
    { method: "POST", body, asUser: userId },
    parseMobileDailyProblemAnswerResponse,
    dailyProblemFailureOf,
  );
  if ("value" in result)
    for (const listener of answerListeners) listener(userId);
  return result;
}

const answerListeners = new Set<(userId: string) => void>();

/** 保存完了を購読し、送信待ちでホームへ戻った場合も解答済みに更新する。 */
export function subscribeDailyProblemAnswers(
  listener: (userId: string) => void,
): () => void {
  answerListeners.add(listener);
  return () => {
    answerListeners.delete(listener);
  };
}
