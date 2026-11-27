import type { ReactNode } from "react";

import { CheckIcon } from "@/app/[locale]/(user)/_components/icons/check-icon";
import { GiftIcon } from "@/app/[locale]/(user)/_components/icons/gift-icon";
import { ClockIcon } from "@/app/[locale]/(user)/_components/icons/clock-icon";
import { XMarkIcon } from "@/app/[locale]/(user)/_components/icons/x-mark-icon";
import {
  notificationAppearance,
  type NotificationAppearance,
} from "@mahjong-scoring/features/notifications/types";

interface NotificationTypeIconProps {
  readonly type: string;
}

/**
 * 通知の行頭に置く種別のアイコン
 * 通知種別アイコン
 *
 * 行の「先頭の視覚要素」のスロット。行為者を持つ通知（フォロー等）が来たら
 * ここをアバターに差し替える。装飾なので読み上げない（文面が内容を持つ）。
 *
 * 種別ごとの見た目（良い知らせは緑、取り消しは赤のバツ、期限切れと未知の種別は
 * 中立の時計）はモバイルと共有の `notificationAppearance` が決め、ここは色の class と
 * アイコンの部品を当てるだけ。影は付けない（押せる面の記号なので）。
 */
export function NotificationTypeIcon({ type }: NotificationTypeIconProps) {
  const { icon, tone } = notificationAppearance(type);
  return (
    <span
      aria-hidden="true"
      className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${TONE_CLASSES[tone]}`}
    >
      {ICONS[icon]}
    </span>
  );
}

/** 見た目の系統ごとの色 */
const TONE_CLASSES: Readonly<Record<NotificationAppearance["tone"], string>> = {
  good: "border-success bg-success-subtle text-success-strong",
  revoked: "border-destructive bg-destructive-subtle text-destructive",
  neutral: "border-surface-300 bg-surface-50 text-surface-600",
};

/** 記号ごとのアイコン */
const ICONS: Readonly<Record<NotificationAppearance["icon"], ReactNode>> = {
  check: <CheckIcon className="size-4" />,
  gift: <GiftIcon className="size-4" />,
  close: <XMarkIcon className="size-4" />,
  clock: <ClockIcon className="size-4" />,
};
