"use server";

import { z } from "zod";
import { isUuidShape } from "../../_lib/uuid";
import type { ActionResult } from "@/lib/action-types";
import { db, type BenefitGrant } from "@/lib/db";
import { isBenefitGrantCategory } from "@/lib/entitlements/benefit-grant-categories";
import { insertBenefitGrant } from "@/lib/entitlements/benefit-grants";
import { logExternalError } from "@/lib/log-error";
import { notifyQuietly } from "@/lib/notifications/create-notification";
import { NotificationTargetType } from "@/lib/notifications/types";
import {
  BENEFIT_GRANT_BODY_MAX_LENGTH,
  BENEFIT_GRANT_TITLE_MAX_LENGTH,
} from "@mahjong-scoring/features/notifications/message";
import { NotificationType } from "@mahjong-scoring/features/notifications/types";

import { requireAdminActor } from "../../_lib/auth";
import { MODERATION_REASON_MAX_LENGTH } from "../_lib/moderation-reason";
import {
  GRANT_DURATION_DAYS,
  isGrantDurationKey,
} from "../_lib/grant-durations";
import {
  ModerationActionKind,
  recordModerationAction,
} from "../_lib/moderation";
import { revalidateBenefitGrantViews } from "../_lib/revalidate";

/** 省略できる文。長さの上限は `optionalText` が項目ごとに見る */
const optionalTextSchema = z.string().optional();

/** お知らせの文（タイトルと本文。どちらも省略できる） */
const noticeSchema = z.object({
  title: optionalTextSchema,
  body: optionalTextSchema,
});

/** 付与の失敗理由 */
export type GrantBenefitsError =
  | "unauthorized"
  | "invalidDuration"
  | "invalidCategory"
  | "invalidReason"
  | "invalidNotice"
  | "grantFailed";

/**
 * ユーザーに Pro の特典を手動で付与する Server Action
 * 特典付与
 *
 * 付与行（`benefit_grants`）と監査ログ（`moderation_actions`）を 1 つの
 * トランザクションで書く。どちらか片方だけ残らない。書けたら付与先に
 * 通知する（トランザクションの外。通知の失敗で付与は失敗しない）。
 *
 * プランは `pro` 固定（特典を個別に選ばせない）。期間は列挙した選択肢から
 * （`grant-durations.ts`）。種別（`benefit-grant-categories.ts`）は必須で、理由は任意。
 * 種別は運営の内部の分類で、付与行と監査ログにだけ残す（通知には載せない）。
 *
 * @design 付与の理由だけ任意（BAN と取り消しは必須のまま）
 * 「なぜ付与したか」は必須の種別が持ち、理由はその補足のメモになる。定型の付与
 * （テンプレートで種別・期間・通知を埋めるもの）では書くことが無い。BAN と取り消しは
 * 例外の操作で、種別に当たる分類も無いので、理由を残させる。
 *
 * 通知のタイトルと本文（`notice`）は任意。タイトルは一覧の 1 行をそのまま置き換え
 * （空なら既定の「運営から Pro が付与されました…」）、本文は行を開くと出る
 * （文面と詳細の組み立ては features の `buildNotificationMessage` /
 * `buildNotificationDetail`）。理由は運営の内部メモで利用者に出さないので、
 * 利用者に見せる文は別の欄で受ける。送った文は通知の metadata と監査ログに残る。
 *
 * @param targetUserId - 付与先
 * @param duration - 期間のキー。クライアントの入力なので絞る
 * @param category - 付与の種別のキー。クライアントの入力なので絞る
 * @param reason - 付与の理由。空なら記録しない
 * @param notice - 通知のタイトルと本文。空なら既定の文面・本文なし
 */
export async function grantBenefits(
  targetUserId: string,
  duration: string,
  category: string,
  reason: string,
  notice: { readonly title?: string; readonly body?: string } = {},
): Promise<ActionResult<GrantBenefitsError>> {
  const admin = await requireAdminActor();
  if ("error" in admin) {
    return admin;
  }
  const { actorId, ipAddress } = admin;
  // 引数の型は呼び出し側の約束でしかない。文字列でない理由・お知らせの文は
  // `.trim()` で投げ、uuid の形でない ID は Postgres が投げる
  if (!isUuidShape(targetUserId)) return { error: "grantFailed" };
  if (!optionalTextSchema.safeParse(reason).success)
    return { error: "invalidReason" };
  if (!noticeSchema.safeParse(notice).success)
    return { error: "invalidNotice" };

  if (!isGrantDurationKey(duration)) {
    return { error: "invalidDuration" };
  }

  if (!isBenefitGrantCategory(category)) {
    return { error: "invalidCategory" };
  }

  const trimmedReason = optionalText(reason, MODERATION_REASON_MAX_LENGTH);
  if (trimmedReason === null) {
    return { error: "invalidReason" };
  }

  const title = optionalText(notice.title, BENEFIT_GRANT_TITLE_MAX_LENGTH);
  const body = optionalText(notice.body, BENEFIT_GRANT_BODY_MAX_LENGTH);
  if (title === null || body === null) {
    return { error: "invalidNotice" };
  }

  let granted: BenefitGrant | undefined;
  try {
    await db.transaction(async (tx) => {
      const grant = await insertBenefitGrant(tx, {
        userId: targetUserId,
        plan: "pro",
        reason: trimmedReason,
        category,
        grantedBy: actorId,
        durationDays: GRANT_DURATION_DAYS[duration],
      });

      await recordModerationAction(tx, {
        actorId,
        action: ModerationActionKind.GrantBenefits,
        targetId: targetUserId,
        reason: trimmedReason,
        ipAddress,
        metadata: {
          grantId: grant.id,
          plan: grant.plan,
          category,
          benefits: grant.benefits,
          expiresAt: grant.expiresAt?.toISOString() ?? null,
          ...(title === undefined ? {} : { title }),
          ...(body === undefined ? {} : { body }),
        },
      });
      granted = grant;
    });
  } catch (error) {
    logExternalError("grantBenefits", "failed to grant benefits", error);
    return { error: "grantFailed" };
  }

  if (granted) {
    await notifyQuietly({
      userId: targetUserId,
      type: NotificationType.BenefitGranted,
      target: { type: NotificationTargetType.BenefitGrant, id: granted.id },
      metadata: {
        plan: granted.plan,
        expiresAt: granted.expiresAt?.toISOString(),
        title,
        body,
      },
    });
  }

  revalidateBenefitGrantViews();
  return { success: true };
}

/**
 * 任意の文を前後の空白を除いて返す。空なら undefined、上限を超えたら null
 */
function optionalText(
  value: string | undefined,
  maxLength: number,
): string | undefined | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") return undefined;
  return trimmed.length > maxLength ? null : trimmed;
}
