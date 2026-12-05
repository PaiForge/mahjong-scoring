"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { PracticeIcon } from "@/app/[locale]/(user)/_components/icons/practice-icon";
import { localizedHref } from "@/i18n/public-path";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { isMyRecordMenuType } from "@mahjong-scoring/features/my-record/menu-scope";
import {
  activityRecordsPeriod,
  summarizeActivity,
  type ActivityDayEntry,
} from "@mahjong-scoring/features/mypage/activity-summary";
import {
  menuTypeToMessageKey,
  type PracticeMenuType,
} from "@mahjong-scoring/features/practice-menu-types";
import { myRecordPracticeHref } from "@mahjong-scoring/features/routes";

interface ActivityBreakdownProps {
  /** 内訳に数える日々（棒・マスを選んでいればその日だけ） */
  readonly days: readonly ActivityDayEntry[];
  /** 日を選んでいるか（内訳が空のときの文言を選ぶ） */
  readonly isDaySelected: boolean;
  /** 選んでいないときに並べている日数（直近 7 日） */
  readonly recentDaysCount: number;
  /** 「今」（ISO 8601）。開くマイレコードの期間の境界をサーバーと同じ時刻で切る */
  readonly now: string;
  /**
   * ページの言語。マイレコードはマイページを出している言語ではどれも出している
   * （`mypage-link-targets.test.ts`）ので、公開状態の表は引かずに同じ言語で張る。
   * 表（`route-policy`）はクライアントの束に入れない（`client-bundle-boundaries.test.ts`）
   */
  readonly locale: SupportedLocale;
}

/** 行の頭のアイコンの地・右端の矢印の幅（押せない行も同じ幅を空ける） */
const TILE_CLASSES =
  "flex size-7 shrink-0 items-center justify-center rounded-lg";
const CHEVRON_SLOT_CLASSES = "flex w-4 shrink-0 justify-center";
const ROW_CLASSES =
  "-mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1.5";

/**
 * アクティビティの練習ごとの内訳
 * アクティビティ内訳
 *
 * アプリのマイページ（blindfold-chess のマイページと同じ形）と同じに、内訳を
 * 常に出す。行は頭に練習アイコン（淡緑の補助面に濃い緑の絵）を置き、マイレコードが
 * 扱う練習（昇級試験以外）ならその練習のマイレコードへのリンクにする。期間は
 * その練習の経験値があるいちばん新しい日を含む期間（`activityRecordsPeriod`）。
 * 押せない行（昇級試験・「その他」）も矢印の幅を空け、経験値の列をそろえる。
 *
 * 練習名の辞書は `practice.practices.<key>` が `title` / `shortTitle` /
 * `description` を持つオブジェクトなので、末端の `shortTitle` まで指定する。
 * オブジェクトを指すと next-intl は訳文ではなくキーのパスを描画する。
 */
export function ActivityBreakdown({
  days,
  isDaySelected,
  recentDaysCount,
  now,
  locale,
}: ActivityBreakdownProps) {
  const t = useTranslations("mypage.heatmap");
  const tMenu = useTranslations("practice.practices");
  const expSuffix = t("expSuffix");
  const { breakdown } = summarizeActivity(days, undefined);

  if (breakdown.rows.length === 0 && breakdown.otherExp === 0) {
    return (
      <p className="flex min-h-11 items-center text-sm text-surface-500">
        {isDaySelected
          ? t("noActivity")
          : t("noActivityLastDays", { days: recentDaysCount })}
      </p>
    );
  }

  const hrefOf = (menuType: PracticeMenuType) =>
    localizedHref(
      myRecordPracticeHref(
        menuType,
        activityRecordsPeriod(days, menuType, new Date(now)),
      ),
      locale,
    );

  return (
    <ul className="space-y-0.5 text-sm">
      {breakdown.rows.map(({ menuType, exp }) => {
        // 例: practice.practices.machiFu.shortTitle
        const name = tMenu(`${menuTypeToMessageKey(menuType)}.shortTitle`);
        const content = (
          <>
            <span
              aria-hidden="true"
              className={`${TILE_CLASSES} bg-brand-subtle text-brand-subtle-foreground`}
            >
              <PracticeIcon menuType={menuType} className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
              {name}
            </span>
            <span className="tabular-nums text-surface-600">
              {exp} {expSuffix}
            </span>
          </>
        );
        return (
          <li key={menuType}>
            {isMyRecordMenuType(menuType) ? (
              <Link
                href={hrefOf(menuType)}
                className={`group ${ROW_CLASSES} transition-colors hover:bg-surface-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
                title={t("openRecordsHint")}
              >
                {content}
                <span
                  aria-hidden="true"
                  className={`${CHEVRON_SLOT_CLASSES} text-surface-400 group-hover:text-foreground`}
                >
                  <ChevronRightIcon />
                </span>
              </Link>
            ) : (
              <div className={ROW_CLASSES}>
                {content}
                <span aria-hidden="true" className={CHEVRON_SLOT_CLASSES} />
              </div>
            )}
          </li>
        );
      })}
      {breakdown.otherExp > 0 && (
        <li>
          <div className={ROW_CLASSES}>
            <span aria-hidden="true" className={TILE_CLASSES} />
            <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
              {t("otherMenuTypes")}
            </span>
            <span className="tabular-nums text-surface-600">
              {breakdown.otherExp} {expSuffix}
            </span>
            <span aria-hidden="true" className={CHEVRON_SLOT_CLASSES} />
          </div>
        </li>
      )}
    </ul>
  );
}
