"use client";

import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";
import type { PracticeStartCtaLabels } from "@mahjong-scoring/features/practice/start-cta-labels";
import {
  practicePlayHref,
  practiceTrainingHref,
} from "@mahjong-scoring/features/routes";

import { useTableMode } from "@/app/_hooks/use-table-mode";
import { localizedHref } from "@/i18n/public-path";

import { usePageLocale } from "../_hooks/use-page-locale";
import { PRACTICE_SCROLL_HASH } from "../_lib/scroll-anchor";
import { PracticeStartCta } from "./practice-start-cta";

/**
 * 出題設定を持たない練習の開始導線
 * 形式別の開始導線
 *
 * 利用者が選んでいるモード（四麻 / 三麻のルール）で始まる URL を組む。モードは
 * 端末にあってサーバーからは読めないので、サーバーの HTML は四麻のリンクを持ち、
 * 三麻の人のリンクはハイドレーション後に替わる。三麻に対応していない練習では
 * 三麻のモードでも四麻のリンクのまま（`practicePlayHref` が形式を載せない）。
 *
 * 出題設定を持つ練習は `VariantStartPanel` が設定と一緒に同じことをする。
 */
export function TableModeStartCta({
  slug,
  labels,
}: {
  readonly slug: PracticeMenuSlug;
  readonly labels: PracticeStartCtaLabels;
}) {
  const locale = usePageLocale();
  const { sanmaRule } = useTableMode();
  return (
    <PracticeStartCta
      playHref={localizedHref(
        `${practicePlayHref(slug, undefined, sanmaRule)}${PRACTICE_SCROLL_HASH}`,
        locale,
      )}
      trainingHref={localizedHref(
        `${practiceTrainingHref(slug, undefined, sanmaRule)}${PRACTICE_SCROLL_HASH}`,
        locale,
      )}
      labels={labels}
    />
  );
}
