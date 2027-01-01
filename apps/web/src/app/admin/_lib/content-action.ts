import { DEFAULT_TABLE_FORMAT, type TableFormat } from "@mahjong-scoring/core";

import { moderationActions } from "../../../lib/db";
import type { TransactionClient } from "../../../lib/db";

/**
 * 利用者以外を対象にした管理者の操作の種類（`moderation_actions.action` の値）
 * コンテンツ操作種別
 *
 * 広告・お知らせ・トラッキング ID・本日の問題・問題の報告・作成した問題の
 * Server Action と 1 対 1。利用者を対象にした
 * 操作は `admin/users/_lib/moderation.ts` の `ModerationActionKind`。どちらも
 * 監査ログの絞り込み（`audit-log/page.tsx`）の選択肢と同じ文字列。
 */
export const ContentActionKind = {
  CreateAdCreative: "create_ad_creative",
  UpdateAdCreative: "update_ad_creative",
  /** スロット内の並びを動かした（端で動かせなかったときは記録しない） */
  MoveAdCreative: "move_ad_creative",
  SetAdCreativeActive: "set_ad_creative_active",
  /** 同じ題の広告の掲載 / 停止をまとめて切り替えた */
  SetAdCreativeActiveByTitle: "set_ad_creative_active_by_title",
  /** 同じ題の広告のリンクをまとめて書き換えた */
  SetAdCreativeHrefByTitle: "set_ad_creative_href_by_title",
  /** Amazon のトラッキング ID を設定・差し替え・削除した */
  SetAmazonTrackingId: "set_amazon_tracking_id",
  CreateAnnouncement: "create_announcement",
  UpdateAnnouncement: "update_announcement",
  DeleteAnnouncement: "delete_announcement",
  SetDailyProblemVisibility: "set_daily_problem_visibility",
  /** 同じ問題への未対応の報告をまとめて閉じた */
  CloseProblemReport: "close_problem_report",
  /** 盤面を手で入力して、作成した問題の一覧に足した */
  CreateCuratedProblem: "create_curated_problem",
  UpdateCuratedProblemNote: "update_curated_problem_note",
  /** 作成した問題の一覧から外した（盤面の行は残る） */
  DeleteCuratedProblem: "delete_curated_problem",
} as const;
export type ContentActionKind =
  (typeof ContentActionKind)[keyof typeof ContentActionKind];

/**
 * 利用者以外の対象の種別（`moderation_actions.target_type` の値）
 * コンテンツ操作対象種別
 *
 * 対象は `target_key`（文字列）で指す。
 * - `ad_creative` — 広告の id
 * - `ad_title` — 既定ロケールの題。題で束ねる操作は画面で束ねた時点の題を
 *   鍵にするので、改題すると同じ束を鍵で追えなくなる（行の id は metadata に残す）
 * - `ad_network_setting` — {@link adNetworkSettingKey} の形（`amazon_jp:web`）
 * - `announcement` — お知らせの id
 * - `daily_problem` — {@link dailyProblemTargetKey} の形（`2026-11-17`・`2026-11-17:sanma`）
 * - `practice_problem` — 問題の id（`practice_problems.id`）。問題の報告を閉じる
 *   操作の対象は報告ではなく問題で、閉じた報告の id は metadata に残す
 * - `curated_problem` — 作成した問題の id（`curated_problems.id`）。盤面の行の id は
 *   metadata に残す
 */
export const ContentActionTargetType = {
  AdCreative: "ad_creative",
  AdTitle: "ad_title",
  AdNetworkSetting: "ad_network_setting",
  Announcement: "announcement",
  DailyProblem: "daily_problem",
  PracticeProblem: "practice_problem",
  CuratedProblem: "curated_problem",
} as const;
export type ContentActionTargetType =
  (typeof ContentActionTargetType)[keyof typeof ContentActionTargetType];

/** 広告ネットワーク設定の `target_key`（`<network>:<platform>`） */
export function adNetworkSettingKey(network: string, platform: string): string {
  return `${network}:${platform}`;
}

/**
 * 本日の問題の `target_key`。四麻は日付だけ、三麻は `<日付>:sanma`
 *
 * 四麻を日付だけにするのは、三麻を分ける前に残した記録と同じ鍵で追えるようにするため。
 */
export function dailyProblemTargetKey(
  day: string,
  tableFormat: TableFormat,
): string {
  return tableFormat === DEFAULT_TABLE_FORMAT ? day : `${day}:${tableFormat}`;
}

/** コンテンツ操作の対象 */
export interface ContentActionTarget {
  readonly type: ContentActionTargetType;
  readonly key: string;
}

/** コンテンツ操作の記録内容 */
interface ContentActionRecord {
  readonly actorId: string;
  readonly action: ContentActionKind;
  readonly target: ContentActionTarget;
  readonly ipAddress: string | undefined;
  /**
   * 操作の付随情報。変更前後の値を `before` / `after` に入れる。一括の操作は
   * 行ごとに前の値が違うので `before` を行の配列にする
   */
  readonly metadata: Record<string, unknown>;
}

/**
 * 利用者以外を対象にした操作を監査ログ（`moderation_actions`）に残す
 * コンテンツ操作記録
 *
 * 本体の書き込みと同じトランザクションで呼ぶ。記録が書けなければ操作も
 * 失敗にする（`moderation_actions` の TSDoc）。`target_id` は持たず、対象は
 * `target_key` に入れる（CHECK が両立を弾く）。
 */
export async function recordContentAction(
  tx: TransactionClient,
  record: ContentActionRecord,
): Promise<void> {
  await tx.insert(moderationActions).values({
    actorId: record.actorId,
    action: record.action,
    targetType: record.target.type,
    targetKey: record.target.key,
    ipAddress: record.ipAddress,
    metadata: record.metadata,
  });
}
