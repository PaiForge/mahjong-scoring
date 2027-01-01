/**
 * 作成した問題の読み書き（管理画面のサーバー）
 * 作成した問題の保存
 *
 * @description
 * 管理者が手で入力した盤面を保存問題（`practice_problems`）に保存し、作成した問題の
 * 一覧（`curated_problems`）に足す・メモを直す・一覧から外す。どの書き込みも監査ログと
 * 同じトランザクションで行う。認証と入力の検証は Server Action（`_actions/`）が済ませる。
 *
 * @design 盤面の保存は一覧へ足すトランザクションの外で先に行う
 * 盤面の保存（`ensurePracticeProblem`）は、練習の出題・報告・公開 URL の発行と同じ
 * 冪等な経路で、属性の計算まで自分で行う。一覧へ足すのに失敗して盤面の行だけが残っても、
 * 練習で出題して保存した行と区別が付かず、害が無い。同じ入力で保存し直せば続きから進む。
 *
 * @design 本日の問題の候補から外さない
 * 保存した盤面は保存問題の行なので、翌日以降の本日の問題の候補に入る（適格判定を通れば）。
 * 手で作った盤面を候補から外す印は持っていない — 同じ盤面が練習から先に保存されていれば
 * 由来も `admin` にならず、外すなら一覧（`curated_problems`）との結合が要る。
 */
import "server-only";

import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";
import { asc, desc, eq, sql } from "drizzle-orm";

import {
  curatedProblems,
  db,
  practiceProblems,
  type CuratedProblem,
  type PracticeProblem,
} from "@/lib/db";
import { resolvePagination } from "@/lib/pagination";
import { ensurePracticeProblem } from "@/lib/practice-problems/archive";

import {
  ContentActionKind,
  ContentActionTargetType,
  recordContentAction,
} from "../../_lib/content-action";

/** 一覧の 1 ページの問題数（1 問が盤面と正解の表で縦に長い） */
export const CURATED_PROBLEMS_PAGE_SIZE = 10;

/** 操作した管理者（監査ログに残す） */
export interface CuratedProblemActor {
  readonly actorId: string;
  readonly ipAddress: string | undefined;
}

/** {@link createCuratedProblem} の結果 */
export interface CreatedCuratedProblem {
  /** 作成した問題の id（`curated_problems.id`） */
  readonly id: string;
  /** 新しく一覧に足したか。偽なら同じ盤面が既に一覧にあり、メモも変えていない */
  readonly created: boolean;
}

/**
 * 検証済みの盤面を保存し、作成した問題の一覧に足す
 * 作成した問題の追加
 *
 * 同じ盤面が既に一覧にあれば何も書かず、その行の id を返す（メモは上書きしない。
 * 先に書いたメモを、気づかないうちに消さないため）。盤面が練習から保存済みなら
 * その行を指す。
 *
 * @param request - 検証済みの盤面（`parseProblemDraft` を通ったもの）
 * @param note - メモ（前後の空白を除いたもの）
 * @throws DB の読み書きに失敗したとき
 */
export async function createCuratedProblem(
  request: PracticeProblemArchiveRequest,
  note: string,
  actor: CuratedProblemActor,
): Promise<CreatedCuratedProblem> {
  const problemId = await ensurePracticeProblem(request, "admin");
  return db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(curatedProblems)
      .values({ problemId, note })
      .onConflictDoNothing({ target: curatedProblems.problemId })
      .returning();
    if (!inserted) {
      const [existing] = await tx
        .select({ id: curatedProblems.id })
        .from(curatedProblems)
        .where(eq(curatedProblems.problemId, problemId))
        .limit(1);
      // 一意制約に当たったのに行が無い = 間に一覧から外された。通常は起こらない
      if (!existing) throw new Error("curated problem vanished after conflict");
      return { id: existing.id, created: false };
    }
    await recordContentAction(tx, {
      ...actor,
      action: ContentActionKind.CreateCuratedProblem,
      target: {
        type: ContentActionTargetType.CuratedProblem,
        key: inserted.id,
      },
      metadata: { after: inserted },
    });
    return { id: inserted.id, created: true };
  });
}

/**
 * 作成した問題のメモを書き換える
 * 作成した問題のメモ更新
 *
 * @returns 行が無ければ false
 * @throws DB の読み書きに失敗したとき
 */
export async function updateCuratedProblemNote(
  id: string,
  note: string,
  actor: CuratedProblemActor,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(curatedProblems)
      .where(eq(curatedProblems.id, id))
      .for("update");
    if (!before) return false;
    await tx
      .update(curatedProblems)
      .set({ note, updatedAt: new Date() })
      .where(eq(curatedProblems.id, id));
    await recordContentAction(tx, {
      ...actor,
      action: ContentActionKind.UpdateCuratedProblemNote,
      target: { type: ContentActionTargetType.CuratedProblem, key: id },
      metadata: {
        problemId: before.problemId,
        before: before.note,
        after: note,
      },
    });
    return true;
  });
}

/**
 * 作成した問題を一覧から外す
 * 作成した問題の削除
 *
 * 消すのは一覧の行（とメモ）だけで、盤面の行（`practice_problems`）は残す。公開 URL は
 * 開けるままで、本日の問題や報告が同じ盤面を指していても壊れない。メモは他に残らない
 * ので、消した行ごと監査ログの `before` に残す。
 *
 * @returns 行が無ければ false
 * @throws DB の読み書きに失敗したとき
 */
export async function deleteCuratedProblem(
  id: string,
  actor: CuratedProblemActor,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(curatedProblems)
      .where(eq(curatedProblems.id, id))
      .returning();
    if (!deleted) return false;
    await recordContentAction(tx, {
      ...actor,
      action: ContentActionKind.DeleteCuratedProblem,
      target: { type: ContentActionTargetType.CuratedProblem, key: id },
      metadata: { before: deleted },
    });
    return true;
  });
}

/** 一覧の 1 問（一覧の行と、盤面の行） */
export interface CuratedProblemEntry {
  readonly curated: CuratedProblem;
  readonly problem: PracticeProblem;
}

/** 一覧の 1 ページ */
export interface CuratedProblemsPage {
  readonly entries: readonly CuratedProblemEntry[];
  readonly total: number;
  readonly page: number;
  readonly totalPages: number;
}

/**
 * 作成した問題を、一覧に足した新しい順に 1 ページ読む
 * 作成した問題一覧取得
 *
 * ページ番号は 1 から数え、範囲外は端に寄せる。
 *
 * @param page - URL から来たページ番号
 * @throws DB の読み取りに失敗したとき（「0 件」と取り違えないよう握りつぶさない）
 */
export async function fetchCuratedProblems(
  page: number,
): Promise<CuratedProblemsPage> {
  const [counted] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(curatedProblems);
  const total = counted?.total ?? 0;
  const { currentPage, totalPages, limit, offset } = resolvePagination(
    page,
    total,
    CURATED_PROBLEMS_PAGE_SIZE,
  );
  const entries = await db
    .select({ curated: curatedProblems, problem: practiceProblems })
    .from(curatedProblems)
    .innerJoin(
      practiceProblems,
      eq(practiceProblems.id, curatedProblems.problemId),
    )
    .orderBy(desc(curatedProblems.createdAt), asc(curatedProblems.id))
    .limit(limit)
    .offset(offset);
  return { entries, total, page: currentPage, totalPages };
}
