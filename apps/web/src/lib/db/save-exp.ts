/**
 * EXP 永続化
 * 経験値永続化
 *
 * @description
 * チャレンジ完了に伴う経験値付与の DB 操作。
 * トランザクション内で `exp_events` に冪等 INSERT し、
 * 新規挿入の場合のみ `user_exp` を加算する。
 *
 * @see {@link @mahjong-scoring/core} 計算ロジック（calculateExp, buildExpInfo）
 * @see {@link ./save-challenge-result.ts} 呼び出し元のトランザクション
 */
import { buildExpInfo, calculateExp } from "@mahjong-scoring/core";
import type { ExpInfo, TableFormat } from "@mahjong-scoring/core";
import type { TransactionClient } from "./index";
import { and, eq, sql } from "drizzle-orm";

import { db } from "./index";
import { expEvents, userExp } from "./schema";

/** Drizzle の `db.transaction()` コールバック引数の型 */

interface GrantChallengeExpParams {
  readonly userId: string;
  readonly challengeResultId: string;
  readonly menuType: string;
  readonly score: number;
  readonly incorrectAnswers: number;
  readonly timeTaken: number;
  readonly leaderboardKey: string;
  readonly tableFormat: TableFormat;
}

/**
 * チャレンジ完了に対する EXP を計算して付与する
 * チャレンジ経験値付与
 *
 * 未登録の練習種別 (`MODULE_WEIGHT` に無い `menuType`) は `undefined` を返し、
 * EXP 付与を完全にスキップする（開発中の練習で誤って EXP を付与しないため）。
 *
 * 冪等性: `(source, source_id)` の partial unique index に依存し、
 * 同じ `challengeResultId` に対する二重付与を防ぐ。重複検知時は既存イベントの
 * `amount` と metadata から `ExpInfo` を再構築して返す。
 *
 * @param tx トランザクションクライアント
 * @param params ユーザー・チャレンジ結果・スコア情報
 * @returns 付与結果、または `undefined`（未登録 menuType で付与スキップ）
 */
export async function grantChallengeExp(
  tx: TransactionClient,
  params: GrantChallengeExpParams,
): Promise<ExpInfo | undefined> {
  const {
    userId,
    challengeResultId,
    menuType,
    score,
    incorrectAnswers,
    timeTaken,
    leaderboardKey,
    tableFormat,
  } = params;

  const expResult = calculateExp({ score, incorrectAnswers, menuType });
  if (expResult === undefined) {
    // 未登録の menuType: EXP 付与をスキップ（デフォルト重みは与えない）
    return undefined;
  }

  // 1. exp_events に仮 INSERT（冪等: (source, source_id) の partial unique index）
  //
  //    Postgres の ON CONFLICT 推論は partial unique index の predicate を
  //    完全一致で指定する必要があるため、schema.ts の `.where(source_id IS NOT NULL)`
  //    と同じ述語を `where` 句に渡す。これを省くと「no unique or exclusion constraint
  //    matching the ON CONFLICT specification」エラーで実行時に失敗する。
  //
  //    totalExpAfter は user_exp 加算後に UPDATE で埋める（levelUp 判定の再構築用）。
  const inserted = await tx
    .insert(expEvents)
    .values({
      userId,
      source: "challenge_result",
      sourceId: challengeResultId,
      menuType,
      amount: expResult.totalExp,
      metadata: {
        score,
        incorrectAnswers,
        timeTaken,
        leaderboardKey,
        tableFormat,
        baseExp: expResult.baseExp,
        accuracyMultiplier: expResult.accuracyMultiplier,
      },
    })
    .onConflictDoNothing({
      target: [expEvents.source, expEvents.sourceId],
      where: sql`${expEvents.sourceId} IS NOT NULL`,
    })
    .returning({ id: expEvents.id, amount: expEvents.amount });

  if (inserted.length === 0) {
    // 重複（再送・リロード等）: 既存イベントを再取得し、metadata から ExpInfo を再構築する
    return await rebuildExpInfoFromExisting(tx, userId, challengeResultId);
  }

  const eventId = inserted[0].id;
  const earned = inserted[0].amount;

  // 2. user_exp を加算 UPSERT
  const [row] = await tx
    .insert(userExp)
    .values({ userId, totalExp: earned })
    .onConflictDoUpdate({
      target: userExp.userId,
      set: {
        totalExp: sql`${userExp.totalExp} + ${earned}`,
        updatedAt: sql`now()`,
      },
    })
    .returning({ totalExp: userExp.totalExp });

  const totalExp = row.totalExp;

  // 3. 付与後の累計 EXP (`totalExpAfter`) を metadata に denormalize する。
  //    これは結果ページのリロード・ディープリンク時に、過去の付与イベント単体から
  //    `levelUp` を再構築できるようにするためのフィールド。
  //    代替案として `user_exp` の履歴を SUM() し直す方法があるが、O(N) クエリが
  //    必要になるため append-only ログのメタデータに書き込む方式を選択している。
  await tx
    .update(expEvents)
    .set({
      metadata: sql`jsonb_set(${expEvents.metadata}, '{totalExpAfter}', to_jsonb(${totalExp}::int))`,
    })
    .where(eq(expEvents.id, eventId));

  return buildExpInfo({ earned, totalExpAfter: totalExp });
}

interface ExistingEventRow {
  readonly amount: number;
  readonly metadata: Record<string, unknown> | null;
}

/**
 * チャレンジ結果に対応する EXP イベントを1件引く
 * EXPイベント取得
 *
 * トランザクション内の再構築と結果ページからの参照が同じ条件で引くため、
 * 絞り込みの知識をここにまとめる。
 *
 * @param client トランザクションクライアントまたは通常の db
 */
function selectChallengeExpEvent(
  client: TransactionClient | typeof db,
  userId: string,
  challengeResultId: string,
): Promise<ExistingEventRow | undefined> {
  return client
    .select({ amount: expEvents.amount, metadata: expEvents.metadata })
    .from(expEvents)
    .where(
      and(
        eq(expEvents.source, "challenge_result"),
        eq(expEvents.sourceId, challengeResultId),
        eq(expEvents.userId, userId),
      ),
    )
    .limit(1)
    .then(([row]) => row);
}

/**
 * `challengeResultId` に対応する既存の EXP イベントから
 * `ExpInfo` を再構築する（冪等再付与・ディープリンク時のフォールバック）。
 */
async function rebuildExpInfoFromExisting(
  tx: TransactionClient,
  userId: string,
  challengeResultId: string,
): Promise<ExpInfo> {
  const existing = await selectChallengeExpEvent(tx, userId, challengeResultId);

  return buildExpInfoFromRow(existing);
}

function buildExpInfoFromRow(row: ExistingEventRow | undefined): ExpInfo {
  if (!row) {
    return {
      earnedExp: 0,
      totalExp: 0,
      level: 0,
      levelUp: false,
      progressPercent: 0,
    };
  }
  const metadata = row.metadata ?? {};
  const rawTotalAfter = metadata["totalExpAfter"];
  const totalExpAfter =
    typeof rawTotalAfter === "number" ? rawTotalAfter : row.amount;
  return buildExpInfo({ earned: row.amount, totalExpAfter });
}

/**
 * 結果ページで `challengeResultId` から過去の EXP 付与情報を引く
 * 経験値情報取得
 *
 * サーバーコンポーネントのリロード・ディープリンクでも EXP カードを
 * 再描画できるようにするためのヘルパー。
 *
 * @param userId 認証済みユーザー ID
 * @param challengeResultId 対象のチャレンジ結果 ID
 * @returns 該当イベントがなければ undefined
 */
export async function getExpInfoByChallengeResultId(
  userId: string,
  challengeResultId: string,
): Promise<ExpInfo | undefined> {
  const event = await selectChallengeExpEvent(db, userId, challengeResultId);

  if (!event) return undefined;
  return buildExpInfoFromRow(event);
}

/** チャレンジの記録を取り除いたときに積む、EXP の取り消しの `exp_events.source` */
export const CHALLENGE_RESULT_REVERSAL_SOURCE = "challenge_result_reversal";

/**
 * 取り除いたチャレンジの記録が付与した EXP を取り消す
 * チャレンジ経験値取り消し
 *
 * 付与の行（`source = 'challenge_result'`）は消さずに、同じ `source_id` で
 * 金額を負にした取り消しの行（{@link CHALLENGE_RESULT_REVERSAL_SOURCE}）を積み、
 * `user_exp.total_exp` を同じだけ下げる。付与の行を残すのは、何をいくら付与して
 * いたかを後から辿れるようにするため。
 *
 * @design 取り消しの行の `created_at` は付与の行と同じ時刻にする
 * `exp_events` を読む側（学習のヒートマップ）は `created_at` の範囲と `menu_type`
 * ごとに `amount` を足す。付与と同じ時刻・同じ練習の行なら、付与が入る範囲に
 * 必ず一緒に入って差し引き 0 になり、読む側を直さずに済む。取り除いた時刻で
 * 積むと、今日の合計が負になり、付与した日は膨らんだまま残る。取り除いた時刻は
 * `metadata.reversedAt` に残す。
 *
 * 冪等: 取り消しの行も `(source, source_id)` の部分一意インデックスを通るので、
 * 2 回目は何も積まず `user_exp` にも触れずに 0 を返す。付与が無い記録（EXP の
 * 対象外の練習）も 0。累計は 0 で止める（手で直した累計が負にならないよう）。
 * レベルは累計から読むときに決まるので、累計と一緒に下がる。
 *
 * @param tx トランザクションクライアント（記録の取り除きと同じもの）
 * @param params.removedAt 取り除いた時刻。記録の `deleted_at` と同じ値を渡す
 *   （ここで時計を読み直すと、同じ 1 回の取り除きに 2 つの時刻が付く）
 * @returns 取り消した EXP。付与が無い・取り消し済みなら 0
 */
export async function reverseChallengeExp(
  tx: TransactionClient,
  params: {
    readonly userId: string;
    readonly challengeResultId: string;
    readonly removedAt: Date;
  },
): Promise<number> {
  const { userId, challengeResultId, removedAt } = params;

  const [grant] = await tx
    .select({
      amount: expEvents.amount,
      menuType: expEvents.menuType,
      createdAt: expEvents.createdAt,
    })
    .from(expEvents)
    .where(
      and(
        eq(expEvents.userId, userId),
        eq(expEvents.source, "challenge_result"),
        eq(expEvents.sourceId, challengeResultId),
      ),
    )
    .limit(1);

  if (!grant) return 0;

  // 推論の述語は grantChallengeExp と同じ（schema.ts の部分インデックスと一致させる）
  const inserted = await tx
    .insert(expEvents)
    .values({
      userId,
      source: CHALLENGE_RESULT_REVERSAL_SOURCE,
      sourceId: challengeResultId,
      menuType: grant.menuType,
      amount: -grant.amount,
      metadata: { reversedAt: removedAt.toISOString() },
      createdAt: grant.createdAt,
    })
    .onConflictDoNothing({
      target: [expEvents.source, expEvents.sourceId],
      where: sql`${expEvents.sourceId} IS NOT NULL`,
    })
    .returning({ id: expEvents.id });

  if (inserted.length === 0) return 0;

  await tx
    .update(userExp)
    .set({
      totalExp: sql`GREATEST(${userExp.totalExp} - ${grant.amount}, 0)`,
      updatedAt: sql`now()`,
    })
    .where(eq(userExp.userId, userId));

  return grant.amount;
}
