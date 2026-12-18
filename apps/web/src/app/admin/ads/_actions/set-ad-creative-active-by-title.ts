"use server";

import { z } from "zod";
import { and, inArray } from "drizzle-orm";

import type { ActionResult } from "@/lib/action-types";
import {
  AD_SLOT_VALUES,
  isAdPlatform,
  slotsForPlatform,
} from "@/lib/ads/registry";
import { adCreatives, db } from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
import { requireAdminActor } from "@/app/admin/_lib/auth";
import {
  ContentActionKind,
  ContentActionTargetType,
  recordContentAction,
} from "@/app/admin/_lib/content-action";

import { creativeIdsWithTitle } from "../_lib/creatives-by-title";
import { revalidateAdCreatives } from "../_lib/revalidate";

/** タイトルの形（空でない文字列。タイトルの上限より十分大きい天井） */
const adTitleSchema = z.string().min(1).max(1000);

/**
 * タイトルが `title` の広告の掲載 / 停止を切り替える
 * タイトル別掲載一括切替
 *
 * 1 冊の本を全スロットでまとめて出す・止める。`platform` を渡せば、その
 * プラットフォーム（web / アプリ）のスロットの行だけ。変えるのは掲載状態だけ。
 * 行ごとに前の掲載状態は違いうるので、監査ログの `before` は行の配列。
 */
export async function setAdCreativeActiveByTitle(
  title: string,
  isActive: boolean,
  platform?: string,
): Promise<
  ActionResult<
    "unauthorized" | "errorSaveFailed" | "errorNotFound",
    { updated: number }
  >
> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;
  // 文字列でないタイトルは SQL の比較に渡さない（空と同じく、該当なし）
  if (!adTitleSchema.safeParse(title).success)
    return { error: "errorNotFound" };
  if (!z.boolean().safeParse(isActive).success)
    return { error: "errorSaveFailed" };
  if (platform !== undefined && !isAdPlatform(platform)) {
    return { error: "errorNotFound" };
  }

  const condition = and(
    inArray(adCreatives.id, creativeIdsWithTitle(title)),
    // 画面が束ねるのはスロットの定義にある行だけ（数と適用先を揃える）
    inArray(
      adCreatives.slot,
      platform === undefined ? AD_SLOT_VALUES : slotsForPlatform(platform),
    ),
  );

  let updated: number;
  try {
    updated = await db.transaction(async (tx) => {
      const before = await tx
        .select({ id: adCreatives.id, isActive: adCreatives.isActive })
        .from(adCreatives)
        .where(condition)
        .for("update");
      if (before.length === 0) return 0;
      const rows = await tx
        .update(adCreatives)
        .set({ isActive, updatedAt: new Date() })
        .where(condition)
        .returning({ id: adCreatives.id });
      await recordContentAction(tx, {
        actorId: admin.actorId,
        action: ContentActionKind.SetAdCreativeActiveByTitle,
        target: { type: ContentActionTargetType.AdTitle, key: title },
        ipAddress: admin.ipAddress,
        metadata: { platform, before, after: isActive },
      });
      return rows.length;
    });
  } catch (error) {
    logExternalError(
      "setAdCreativeActiveByTitle",
      "failed to set ad creatives active by title",
      error,
    );
    return { error: "errorSaveFailed" };
  }
  if (updated === 0) return { error: "errorNotFound" };

  revalidateAdCreatives();
  return { success: true, updated };
}
