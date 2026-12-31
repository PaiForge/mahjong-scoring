/**
 * 問題の公開 URL（`/problems/<公開 ID>`）の発行と読み取り
 * 問題公開URL
 *
 * @description
 * 保存した問題の行（`practice_problems`）に、短い公開 URL を与える。公開 ID は
 * 行の `public_id`（決め方は `db/schema.ts` の `practiceProblems` の説明）で、パスと
 * ID の形は features の `practice/problem-permalink.ts` が持つ。ここが受け持つのは、
 * ID から盤面を引く（{@link findProblemByPublicId}）・盤面から ID を発行する
 * （{@link issueProblemPermalink}）・sitemap に載せる問題を並べる
 * （{@link getIndexableProblemsForSitemap}）の 3 つ。
 *
 * @design URL は DB の行を指す。和了形と聴牌形で形を分けない
 * 種別は行（`practice_problems.kind`）が持つので URL に要らない。1 盤面 = 1 行 =
 * 1 URL になり（同一性の一意制約）、正規 URL が 1 つに定まる。サーバーが URL だけから
 * 盤面を引けるので、問題ごとの title / description を HTML で返せ、後から OGP 画像も
 * 足せる。英語のページは `/en/problems/<公開 ID>`。採らなかった案:
 * - 盤面を符号化して URL に載せる: 鳴き元の違いで同じ問題の URL が複数でき、
 *   sitemap に載せる集合を持てず、特定の問題を止められず、符号化の版を保ち続ける
 *   必要がある。長さも盤面で変わる
 *
 * @design 鳴き元（`from`）は発行した人の盤面と違うことがある
 * 鳴き元は同一性に含めないので、同じ盤面が先に保存されていれば、URL を開いた人は
 * 先に保存された行の鳴き元を見る。点数に効かないのでそのまま受け入れる。同一性に
 * 含めると、同じ問題の URL が 3 つに割れる。
 *
 * @design 公開 URL のページは盤面を 200 で出す。既存の play へ転送しない
 * 転送すると URL ごとのメタデータ（title / description / OGP）を返せない。転送先は
 * noindex の長い URL なので、外部からのリンクの評価も受け取れない。
 *
 * @design 公開 URL の問題は出題の許可（無料枠）を取らない
 * 共有や検索で初めて来た人が、その日の枠を使い切っていても解けるようにするため。
 * 抜け道は小さい。開けるのは保存済みの行だけで、ID は列挙できず、続けて解く次の
 * 問題は通常の枠を通る。
 *
 * @design 発行は「盤面を受け取り、行が無ければ保存して ID を返す」
 * 出題時の保存は取りこぼしを許すので、クライアントは行の ID を知らない。利用者の
 * 操作を問題に結び付ける機能は操作の時点で行の ID を得る、という `archive.ts` の
 * 方針どおり {@link ensurePracticeProblem} を使う。
 * - 入口は web の `POST /api/problems` とアプリの `POST /api/mobile/v1/problems`。
 *   どちらも答え合わせの「共有」が押されたときだけ呼ぶ
 * - 発行できるのはログイン済みの利用者だけ。匿名の書き込み口を作らない方針を保つ。
 *   未ログインの共有は、既存の長い URL（play の `?problem=`）で足りる（features の
 *   `practice/problem-share/share.ts` が落とす）
 * - 回数の枠は IP とアカウントの単位（`rate-limit-ip.ts` の `issueProblemPermalink`）
 * - 停止スイッチ（`PRACTICE_PROBLEM_ARCHIVE_DISABLED`）は見ない。出題ごとの収集を
 *   止めるためのもので、人の操作 1 回の発行は問題の報告と同じく止めない
 */
import "server-only";

import {
  parsePracticeProblemArchiveRequest,
  type PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import { isProblemPublicId } from "@mahjong-scoring/features/practice/problem-permalink";
import { and, asc, eq, isNull } from "drizzle-orm";

import { dailyProblems, db, practiceProblems } from "../db";
import { extractPgErrorCode } from "../db/extract-pg-error-code";
import { logExternalError } from "../log-error";

import { ensurePracticeProblem } from "./archive";
import type { PracticeProblemSource } from "./source";

/**
 * 公開 URL で開ける問題
 * 公開問題
 */
export interface PublishedProblem {
  /** 現行の検証を通った盤面 */
  readonly request: PracticeProblemArchiveRequest;
  /** 本日の問題として出した日（JST の YYYY-MM-DD）。非公開の日・出していない問題は undefined */
  readonly dailyDay: string | undefined;
}

/**
 * 公開 ID の問題を読む
 * 公開問題取得
 *
 * 盤面は現行の保存形式の検証に通してから返す。本日の問題の適格判定は掛けない
 * （本日の問題に出せない盤面も、練習で出した問題として開ける）。本日の問題として
 * 非公開にした日は、日付を返さないだけで盤面は開ける。
 *
 * @param publicId - URL から取った値（未検証）
 * @returns 形の違う ID・行が無い・現行の検証を通らない行は undefined
 * @throws DB の読み取りに失敗したとき（「問題が無い」と区別するため握り潰さない）
 */
export async function findProblemByPublicId(
  publicId: string,
): Promise<PublishedProblem | undefined> {
  if (!isProblemPublicId(publicId)) return undefined;
  const [row] = await db
    .select({
      kind: practiceProblems.kind,
      schemaVersion: practiceProblems.schemaVersion,
      payload: practiceProblems.payload,
      dailyDay: dailyProblems.day,
    })
    .from(practiceProblems)
    // 問題は 1 日にしか出ない（`uq_daily_problems_problem_id`）ので行は増えない
    .leftJoin(
      dailyProblems,
      and(
        eq(dailyProblems.problemId, practiceProblems.id),
        isNull(dailyProblems.withheldReason),
      ),
    )
    .where(eq(practiceProblems.publicId, publicId))
    .limit(1);
  if (!row) return undefined;
  const parsed = parsePracticeProblemArchiveRequest({
    kind: row.kind,
    schemaVersion: row.schemaVersion,
    payload: row.payload,
  });
  if (parsed.isErr()) return undefined;
  return { request: parsed.value, dailyDay: row.dailyDay ?? undefined };
}

/**
 * {@link issueProblemPermalink} の結果
 * 問題公開URL発行結果
 *
 * - `invalid`: 本文が検証を通らなかった（入口は 400）
 * - `saveFailed`: DB の読み書きが失敗した（入口は 500。同じ要求を送り直してよい）
 */
export type IssueProblemPermalinkResult =
  | { readonly ok: true; readonly publicId: string }
  | { readonly ok: false; readonly error: "invalid" | "saveFailed" };

/** 保存した行の公開 ID（DB の生成列）を読む */
async function readPublicId(problemId: string): Promise<string> {
  const [row] = await db
    .select({ publicId: practiceProblems.publicId })
    .from(practiceProblems)
    .where(eq(practiceProblems.id, problemId))
    .limit(1);
  // 直前に確かめた行が無い = 間に消された。通常は起こらない
  if (!row) throw new Error("practice problem vanished before reading its id");
  return row.publicId;
}

/**
 * 未検証の本文を検証し、行が無ければ保存して公開 ID を返す
 * 問題公開URL発行
 *
 * 同じ盤面なら（鳴き元だけが違っても）何度発行しても同じ ID になる。
 * ログに本文（盤面）を出さない。
 *
 * @param input - 要求本文を JSON として読んだ値（未検証）
 * @param source - 届いた入口。新しく保存するときの由来の記録にだけ使う
 */
export async function issueProblemPermalink(
  input: unknown,
  source: PracticeProblemSource,
): Promise<IssueProblemPermalinkResult> {
  const parsed = parsePracticeProblemArchiveRequest(input);
  if (parsed.isErr()) {
    console.warn(
      `[issueProblemPermalink] 発行の要求を受け付けない: ${parsed.error}`,
    );
    return { ok: false, error: "invalid" };
  }
  try {
    const problemId = await ensurePracticeProblem(parsed.value, source);
    return { ok: true, publicId: await readPublicId(problemId) };
  } catch (error) {
    // 例外をそのまま記録しない。Drizzle の失敗のメッセージは SQL のパラメータ
    // （盤面の JSON）を含むので、PostgreSQL のエラーコードだけを残す
    logExternalError(
      "issueProblemPermalink",
      "問題の公開 URL の発行に失敗",
      extractPgErrorCode(error) ?? "unknown",
    );
    return { ok: false, error: "saveFailed" };
  }
}

/**
 * sitemap に載せる問題を読む
 * 公開問題一覧
 *
 * 本日の問題（四麻・三麻）として出し、非公開でない日の分だけ。練習で出しただけの問題は、利用者が
 * 手作りの盤面を送れる表の行なので載せない。
 *
 * @returns 公開 ID と出した日（JST の YYYY-MM-DD）。日付の昇順
 * @throws DB の読み取りに失敗したとき
 */
export async function getIndexableProblemsForSitemap(): Promise<
  readonly { readonly publicId: string; readonly day: string }[]
> {
  return db
    .select({ publicId: practiceProblems.publicId, day: dailyProblems.day })
    .from(dailyProblems)
    .innerJoin(
      practiceProblems,
      eq(dailyProblems.problemId, practiceProblems.id),
    )
    .where(isNull(dailyProblems.withheldReason))
    .orderBy(asc(dailyProblems.day));
}
