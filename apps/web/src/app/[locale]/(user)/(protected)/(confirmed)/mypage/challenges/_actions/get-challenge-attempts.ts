"use server";

import { z } from "zod";

import { getAuthState } from "@/lib/auth";
import { enforceUserRateLimit } from "@/lib/rate-limit-ip";
import type { Fetched } from "@/lib/try-fetch";
import { logExternalError } from "@/lib/log-error";
import type { ChallengeAttempt } from "@mahjong-scoring/features/my-record/types";
import { isMyRecordBoard } from "@mahjong-scoring/features/my-record/menu-scope";
import { fetchChallengeAttempts } from "../_lib/queries";
import type { PracticeBoard } from "@mahjong-scoring/features/practice-menu-types";

/** 現在の期間と比較対象の期間のチャレンジ */
export interface ChallengeAttemptsByPeriod {
  readonly current: ChallengeAttempt[];
  readonly previous: ChallengeAttempt[];
}

/**
 * 1 つの期間の長さの上限。画面が選べる期間は週か月なので、最長の月（31 日）に
 * 夏時間の切り替えの 1 時間ぶんの余裕を足した 32 日
 */
const MAX_RANGE_MS = 32 * 24 * 60 * 60 * 1000;

/**
 * 期間の形（始まり ≦ 終わり、長さは {@link MAX_RANGE_MS} まで）
 *
 * 引数の `Date` は型の約束でしかなく、Server Action を直接呼べば文字列や
 * 不正な日付、何年ぶんもの期間を渡せる。不正な日付は DB のドライバーが投げ、
 * 長い期間は本人の全記録を 1 回で引かせる。
 */
const rangeSchema = z
  .object({ start: z.date(), end: z.date() })
  .refine(
    ({ start, end }) =>
      start <= end && end.getTime() - start.getTime() <= MAX_RANGE_MS,
  );

const rangesSchema = z.object({ current: rangeSchema, previous: rangeSchema });

/**
 * 指定した土俵・期間のチャレンジ一覧を取得する
 * チャレンジ取得アクション
 *
 * 土俵はクライアントから渡るため、マイレコードが扱わない種別
 * （昇級試験）と、その練習に無いバリアントはここでも弾く。画面から
 * 選べなくても、このアクションを直接呼べば引けてしまう。
 *
 * 読めなかったときは空を返さず `{ ok: false }` を返す（{@link Fetched}）。
 * 空は「この期間の記録が無い」と読まれ、障害の間、記録が消えたように見える。
 * 読めなかったのは DB に届かないときと、ログイン済みかどうかを確かめられ
 * なかったとき（`getAuthState` の `unknown`）。未ログインは空（事実として無い）。
 * 期間の形が不正な要求と、アカウント単位の枠（アプリのマイレコードと同じ
 * `readMobileRecords`）を超えた要求も `{ ok: false }`。
 */
export async function getChallengeAttempts(
  board: PracticeBoard,
  currentRangeStart: Date,
  currentRangeEnd: Date,
  previousRangeStart: Date,
  previousRangeEnd: Date,
): Promise<Fetched<ChallengeAttemptsByPeriod>> {
  const ranges = rangesSchema.safeParse({
    current: { start: currentRangeStart, end: currentRangeEnd },
    previous: { start: previousRangeStart, end: previousRangeEnd },
  });
  if (!ranges.success) return { ok: false };
  const { current, previous } = ranges.data;
  try {
    const state = await getAuthState();
    if (state.kind === "unknown") return { ok: false };
    if (state.kind === "signedOut" || !isMyRecordBoard(board)) {
      return { ok: true, value: { current: [], previous: [] } };
    }

    if (enforceUserRateLimit(state.user.id, "readMobileRecords"))
      return { ok: false };

    return {
      ok: true,
      value: await fetchChallengeAttempts(
        state.user.id,
        board,
        current.start,
        current.end,
        previous.start,
        previous.end,
      ),
    };
  } catch (error) {
    logExternalError(
      "getChallengeAttempts",
      "failed to fetch challenge attempts",
      error,
    );
    return { ok: false };
  }
}
