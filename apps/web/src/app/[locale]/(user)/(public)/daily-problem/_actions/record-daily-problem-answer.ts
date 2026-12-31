"use server";

import { z } from "zod";

import { DEFAULT_TABLE_FORMAT, TABLE_FORMATS } from "@mahjong-scoring/core";
import { parseDailyAnswerDetail } from "@mahjong-scoring/features/daily-problem/answer-detail";
import { dailyProblemDaySchema } from "@mahjong-scoring/features/daily-problem/mobile-api";

import { revalidateLocalizedPaths } from "@/i18n/revalidate-localized-paths";
import type { ActionResult } from "@/lib/action-types";
import { recordDailyProblemAnswer } from "@/lib/daily-problem/answers";
import { logExternalError } from "@/lib/log-error";
import {
  resolveRecorder,
  type RecorderErrorCode,
} from "@/lib/resolve-recorder";

/**
 * 本日の問題の解答の記録が返しうるエラーコード
 * 本日の問題解答記録エラーコード
 *
 * - `banned` / `serviceUnavailable`: 記録を書ける本人を決められなかった（{@link RecorderErrorCode}）
 * - `invalidInput`: 入力の形が違う（UI のバグ。盤面からは起きない）
 * - `staleDay`: 日付が変わった・停止中・問題がない。画面に再読込を案内する
 * - `unsupportedDetail`: 詳細の版をこのサーバーが知らない（デプロイの切り替え中）。
 *   保存していない。盤面は預かりを残し、同じ内容を送り直す
 * - `invalidDetail`: 詳細の形が違う（UI のバグ）。保存していない。送り直さない
 * - `recordFailed`: DB への書き込みに失敗した（ログに残す）
 *
 * どのエラーでも盤面の答え合わせは止めない。記録は「解いた」印にすぎず、
 * 答え合わせの表示は採点（クライアント）だけで完結するため。画面は保存状態を別に表示する。
 */
export type RecordDailyProblemAnswerErrorCode =
  | RecorderErrorCode
  | "invalidInput"
  | "recordFailed"
  | "staleDay"
  | "unsupportedDetail"
  | "invalidDetail";

/**
 * 本日の問題の解答を記録する Server Action の戻り値
 * 本日の問題解答記録結果
 *
 * - `{ success: true }`: 記録した。既に記録済みでも最初の解答を保つ
 * - `{ success: true, skipped: 'anonymous' }`: 未ログイン。記録しない（期待された no-op）
 * - `{ error }`: {@link RecordDailyProblemAnswerErrorCode}
 */
export type RecordDailyProblemAnswerResult = ActionResult<
  RecordDailyProblemAnswerErrorCode,
  // oxlint-disable-next-line typescript/no-empty-object-type -- 記録した成功は追加フィールドを持たない
  {} | { readonly skipped: "anonymous" }
>;

/** 入力（クライアント由来なので形を確かめる） */
const inputSchema = z.object({
  /** 表示した利用者と現在のセッションが一致するかを確かめる（認証には使わない） */
  userId: z.string().optional(),
  /** 解いた問題の日付（JST の `YYYY-MM-DD`。ページがサーバーから渡した値） */
  day: dailyProblemDaySchema,
  /**
   * どの形式の本日の問題か。省略は四麻 — 形式を送らない古い版の画面を開いたままの人の
   * 解答を、デプロイの後も四麻として受け取る
   */
  tableFormat: z.enum(TABLE_FORMATS).default(DEFAULT_TABLE_FORMAT),
  /** 閲覧者のルール設定で採点した正誤（「わからない」は false） */
  isCorrect: z.boolean(),
  /**
   * 解答の中身と解答時の条件。ここでは形を見ない — 版の違いと形の違いを分けて
   * 答えるため `parseDailyAnswerDetail` に通す
   */
  detail: z.unknown().optional(),
});

/**
 * 解答済みを読む画面（ロケール非依存のパス）。ホームのカードが「解答済み」を出す
 */
const ANSWER_READER_PATHS = ["/dashboard"] as const;

/**
 * 解答済みを読む画面のキャッシュを、両言語の分とも捨てる
 *
 * 接頭辞なしのパスと言語ごとの内部パス（`/ja/dashboard`・`/en/dashboard`）の
 * 両方で捨てる（理由は {@link revalidateLocalizedPaths}）。
 */
function revalidateAnswerReaders(): void {
  revalidateLocalizedPaths(ANSWER_READER_PATHS);
}

/**
 * 本日の問題の解答（正誤）を記録する Server Action
 * 本日の問題解答記録
 *
 * 本日の問題の盤面が、最初の回答または「わからない」で呼ぶ。通信失敗時は同じ内容を再送する。
 * 答え合わせはクライアントで済んでおり、その正誤と解答の中身を受け取って残す
 * （記録は本人にしか見せず、ランキングも特典も無いので正誤を偽る動機が無い）。
 * 統計が使う判定は、記録の側が受付時の採点で付ける（`lib/daily-problem/answers.ts`）。
 *
 * 誰の解答として残すかは cookie のセッションだけで決める（{@link resolveRecorder}。
 * 書き込む Action なので BAN も確かめ、退会の受付後は未ログインと同じく書かない）。
 * プロフィール（ユーザー名）の有無は問わない — レッスンの完了と同じく、
 * 登録の途中の利用者の解答も残す。レート制限は掛けない（レッスンの完了と同じ。
 * 1 日 1 件の主キーで、何度呼ばれても行は増えない）。
 *
 * - 未ログインは記録せず `{ success: true, skipped: 'anonymous' }`
 * - 日付が今日（JST）でない解答は記録せず捨てる（`staleDay`。前日の問題を今日の
 *   解答として残さない）。画面は今日の問題への再読込を案内する
 * - 既に解答済みなら何も書き換えない（最初の解答が残る）
 * - DB の失敗はログに残して `recordFailed` を返す。盤面は答え合わせを続ける
 *
 * @param input - `{ day, tableFormat?, isCorrect, userId?, detail? }`。`day` はページがサーバーから渡した問題の日付
 */
export async function recordDailyProblemAnswerAction(
  input: unknown,
): Promise<RecordDailyProblemAnswerResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: "invalidInput" };
  const { day, tableFormat, isCorrect } = parsed.data;
  // 読めない詳細を旧記録に落として保存しない（理由は features の契約
  // `daily-problem/mobile-api.ts` の失敗の理由）
  const detail = parseDailyAnswerDetail(parsed.data.detail, tableFormat);
  // 種類を足したら型エラーで気付けるよう、保存に進める種類（`legacy` / `valid`）も列挙する
  switch (detail.kind) {
    case "unsupportedDetail":
      return { error: "unsupportedDetail" };
    case "invalidDetail":
      logExternalError(
        "recordDailyProblemAnswer",
        "本日の問題の解答の詳細の形が不正",
        { day, tableFormat },
      );
      return { error: "invalidDetail" };
    case "legacy":
    case "valid":
      break;
    default: {
      const exhaustive: never = detail;
      return exhaustive;
    }
  }

  const recorder = await resolveRecorder();
  if ("skipped" in recorder) return { success: true, skipped: "anonymous" };
  if ("error" in recorder) return { error: recorder.error };

  if (
    parsed.data.userId !== undefined &&
    parsed.data.userId !== recorder.user.id
  )
    return { success: true, skipped: "anonymous" };

  try {
    const result = await recordDailyProblemAnswer(
      recorder.user.id,
      { day, tableFormat },
      isCorrect,
      new Date(),
      detail.kind === "valid"
        ? { detail: detail.detail, source: "web" }
        : undefined,
    );
    switch (result.kind) {
      case "deleted":
        return { success: true, skipped: "anonymous" };
      case "staleDay":
        return { error: "staleDay" };
      case "recorded":
        revalidateAnswerReaders();
        return { success: true };
      default: {
        const exhaustive: never = result;
        return exhaustive;
      }
    }
  } catch (error: unknown) {
    logExternalError(
      "recordDailyProblemAnswer",
      "本日の問題の解答を記録できなかった",
      error,
    );
    return { error: "recordFailed" };
  }
}
