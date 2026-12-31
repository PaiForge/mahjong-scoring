"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import {
  isLeaderboardBoard,
  isLeaderboardMenuType,
} from "@mahjong-scoring/features/leaderboard/boards";

import type { ActionResult } from "@/lib/action-types";
import { expireLeaderboardBoardCache } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { expHeatmapCacheTag } from "@/lib/db/get-exp-heatmap-data";
import {
  removeChallengeResult,
  type RemovedChallengeResult,
} from "@/lib/db/remove-challenge-result";
import { logExternalError } from "@/lib/log-error";

import { requireAdminActor } from "../../_lib/auth";
import { isUuidShape } from "../../_lib/uuid";
import {
  ModerationActionKind,
  recordModerationAction,
} from "../../users/_lib/moderation";
import { normalizeModerationReason } from "../../users/_lib/moderation-reason";

/** 取り除きの失敗理由 */
export type DeleteChallengeResultError =
  "unauthorized" | "invalidReason" | "notFound" | "deleteFailed";

/**
 * チャレンジの記録を 1 件取り除き、理由を監査ログに残す Server Action
 * チャレンジ記録の取り除き
 *
 * 取り除き（`removeChallengeResult`）と監査ログを 1 つのトランザクションで書く。
 * 監査ログは記録の持ち主を対象（`target_id`）にし、metadata に記録の id・値・
 * 取り除く前後の自己ベスト・取り消した EXP を残す — 記録の行は残るが、
 * 自己ベストと EXP の累計は上書きするので、前の値が残るのはここだけ。
 * 理由は必須（利用者を対象にした操作の共通の規則）。
 *
 * 存在しない記録・取り除き済みの記録は `notFound` で、監査ログも書かない
 * （2 度押しで二重に積まない）。
 *
 * コミットの後、その土俵のランキングと本人の学習ヒートマップのキャッシュを
 * 捨てる（記録の保存と同じもの）。
 *
 * @param resultId - `challenge_results.id`
 * @param reason - 取り除く理由
 */
export async function deleteChallengeResult(
  resultId: string,
  reason: string,
): Promise<ActionResult<DeleteChallengeResultError>> {
  const admin = await requireAdminActor();
  if ("error" in admin) {
    return admin;
  }
  const { actorId, ipAddress } = admin;

  const trimmedReason = normalizeModerationReason(reason);
  if (trimmedReason === undefined) {
    return { error: "invalidReason" };
  }

  // 形の違う文字列を uuid 列と比べると Postgres が例外を投げる
  if (!isUuidShape(resultId)) {
    return { error: "notFound" };
  }

  let removed: RemovedChallengeResult | null;
  try {
    removed = await db.transaction(async (tx) => {
      const result = await removeChallengeResult(tx, resultId, new Date());
      if (!result) return null;

      await recordModerationAction(tx, {
        actorId,
        action: ModerationActionKind.DeleteChallengeResult,
        targetId: result.userId,
        reason: trimmedReason,
        ipAddress,
        metadata: {
          challengeResultId: result.id,
          menuType: result.menuType,
          leaderboardKey: result.leaderboardKey,
          tableFormat: result.tableFormat,
          score: result.score,
          incorrectAnswers: result.incorrectAnswers,
          timeTaken: result.timeTaken,
          recordedAt: result.createdAt.toISOString(),
          bestBefore: result.bestBefore,
          bestAfter: result.bestAfter,
          expReversed: result.expReversed,
        },
      });
      return result;
    });
  } catch (error) {
    logExternalError(
      "deleteChallengeResult",
      "failed to remove challenge result",
      error,
    );
    return { error: "deleteFailed" };
  }

  if (!removed) return { error: "notFound" };

  const { menuType, leaderboardKey, tableFormat } = removed;
  if (isLeaderboardMenuType(menuType)) {
    const board = { menuType, variant: leaderboardKey, tableFormat };
    if (isLeaderboardBoard(board)) {
      expireLeaderboardBoardCache(board);
    }
  }
  if (removed.expReversed > 0) {
    revalidateTag(expHeatmapCacheTag(removed.userId), { expire: 0 });
  }
  revalidatePath("/admin/challenge-results");

  return { success: true };
}
