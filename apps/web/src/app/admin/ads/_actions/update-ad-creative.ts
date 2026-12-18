"use server";

import { isUuidShape } from "@/app/admin/_lib/uuid";
import { eq } from "drizzle-orm";

import type { ActionResult } from "@/lib/action-types";
import { copyFromTranslationRows, copyToTranslationRows } from "@/lib/ads/copy";
import { adCreatives, adCreativeTranslations, db } from "@/lib/db";
import { logExternalError } from "@/lib/log-error";
import { requireAdminActor } from "@/app/admin/_lib/auth";
import {
  ContentActionKind,
  ContentActionTargetType,
  recordContentAction,
} from "@/app/admin/_lib/content-action";

import { toAdCreativeRow } from "../_lib/creative-row";
import { adImageUrlPrefix } from "../_lib/image-url";
import { revalidateAdCreatives } from "../_lib/revalidate";
import {
  type AdCreativeInput,
  type AdCreativeValidationError,
  parseAdCreativeInput,
  validateAdCreative,
} from "../_lib/validation";
import { isAdSlot } from "@/lib/ads/registry";

/** 広告更新の失敗理由 */
export type UpdateAdCreativeError =
  | AdCreativeValidationError
  | "unauthorized"
  | "errorSaveFailed"
  | "errorNotFound";

/**
 * 広告を更新する
 * 広告更新
 *
 * スロットは作成時のまま動かさない（入力の slot は既存の行と一致する
 * 前提で検証にだけ使う）。別の画面に出したい広告は、そのスロットで作り直す。
 * スロットを移すと kind が変わりうるうえ、並び順も別のスロットの中で
 * 決め直す必要があるため。
 *
 * 文言は行ごと入れ替える（消したロケールの行を残さない）。文言の行は
 * 時刻を持たず、入れ替えで id も変わるので、監査ログに更新前の行と文言
 * （`before`）、更新後の値（`after`）を残す。リンク（URL / ASIN）もここで
 * 変わりうる（収益の行き先）。
 */
export async function updateAdCreative(
  id: string,
  data: AdCreativeInput,
): Promise<ActionResult<UpdateAdCreativeError, { id: string }>> {
  const admin = await requireAdminActor();
  if ("error" in admin) return admin;

  // uuid の形でない ID を uuid 列と比べると Postgres が投げる
  if (!isUuidShape(id)) return { error: "errorNotFound" };
  // 型どおりの形でない要求は、項目の検査にも DB にも渡さない
  const input = parseAdCreativeInput(data);
  if (!input) return { error: "errorSaveFailed" };
  const [existing] = await db
    .select({ slot: adCreatives.slot })
    .from(adCreatives)
    .where(eq(adCreatives.id, id))
    .limit(1);
  if (!existing || !isAdSlot(existing.slot)) return { error: "errorNotFound" };
  const slot = existing.slot;

  const validated = validateAdCreative({ ...input, slot }, adImageUrlPrefix());
  if (!validated.ok) return { error: validated.error };
  const { value } = validated;

  let updated: boolean;
  try {
    updated = await db.transaction(async (tx) => {
      // 更新前の値を監査ログに残すため、行を押さえてから読む
      const [before] = await tx
        .select()
        .from(adCreatives)
        .where(eq(adCreatives.id, id))
        .for("update");
      if (!before) return false;
      const beforeCopyRows = await tx
        .select()
        .from(adCreativeTranslations)
        .where(eq(adCreativeTranslations.creativeId, id));
      const beforeCopy = copyFromTranslationRows(beforeCopyRows).get(id) ?? {
        title: {},
        description: {},
      };

      const after = toAdCreativeRow(value, slot);
      await tx
        .update(adCreatives)
        .set({ ...after, updatedAt: new Date() })
        .where(eq(adCreatives.id, id));
      await tx
        .delete(adCreativeTranslations)
        .where(eq(adCreativeTranslations.creativeId, id));
      await tx
        .insert(adCreativeTranslations)
        .values(copyToTranslationRows(id, value.copy));
      await recordContentAction(tx, {
        actorId: admin.actorId,
        action: ContentActionKind.UpdateAdCreative,
        target: { type: ContentActionTargetType.AdCreative, key: id },
        ipAddress: admin.ipAddress,
        metadata: {
          before: { ...before, copy: beforeCopy },
          after: { ...after, copy: value.copy },
        },
      });
      return true;
    });
  } catch (error) {
    logExternalError("updateAdCreative", "failed to update ad creative", error);
    return { error: "errorSaveFailed" };
  }
  if (!updated) return { error: "errorNotFound" };

  revalidateAdCreatives();

  return { success: true, id };
}
