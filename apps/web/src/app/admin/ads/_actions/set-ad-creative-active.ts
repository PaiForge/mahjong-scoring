"use server";

import { z } from "zod";
import { isUuidShape } from "@/app/admin/_lib/uuid";
import { eq } from "drizzle-orm";

import type { ActionResult } from "@/lib/action-types";
import { adCreatives, db } from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
import { requireAdminActor } from "@/app/admin/_lib/auth";
import {
  ContentActionKind,
  ContentActionTargetType,
  recordContentAction,
} from "@/app/admin/_lib/content-action";

import { revalidateAdCreatives } from "../_lib/revalidate";

/**
 * 広告の掲載 / 停止を切り替える
 * 広告掲載切替
 *
 * 削除の操作は持たない。掲載をやめた広告は停止にして残す（`ad_creatives` の
 * TSDoc 参照）。監査ログには切り替える前後の掲載状態を残す。
 */
export async function setAdCreativeActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult<"unauthorized" | "errorSaveFailed" | "errorNotFound">> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;

  // uuid の形でない ID は Postgres が投げ、真偽値でない値は boolean 列で投げる
  if (!isUuidShape(id)) return { error: "errorNotFound" };
  if (!z.boolean().safeParse(isActive).success)
    return { error: "errorSaveFailed" };
  let updated: boolean;
  try {
    updated = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ isActive: adCreatives.isActive })
        .from(adCreatives)
        .where(eq(adCreatives.id, id))
        .for("update");
      if (!before) return false;
      await tx
        .update(adCreatives)
        .set({ isActive, updatedAt: new Date() })
        .where(eq(adCreatives.id, id));
      await recordContentAction(tx, {
        actorId: admin.actorId,
        action: ContentActionKind.SetAdCreativeActive,
        target: { type: ContentActionTargetType.AdCreative, key: id },
        ipAddress: admin.ipAddress,
        metadata: { before: before.isActive, after: isActive },
      });
      return true;
    });
  } catch (error) {
    logExternalError(
      "setAdCreativeActive",
      "failed to set ad creative active",
      error,
    );
    return { error: "errorSaveFailed" };
  }
  if (!updated) return { error: "errorNotFound" };

  revalidateAdCreatives();

  return { success: true };
}
