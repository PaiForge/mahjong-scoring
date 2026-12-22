import Link from "next/link";
import { useTranslations } from "next-intl";

import { BellIcon } from "@/app/[locale]/(user)/_components/icons/bell-icon";
import { ChartIcon } from "@/app/[locale]/(user)/_components/icons/chart-icon";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { OutlineIcon } from "@/app/[locale]/(user)/_components/icons/outline-icon";
import { UserIcon } from "@/app/[locale]/(user)/_components/icons/user-icon";
import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { SkeletonBar } from "@/app/_components/skeleton-bar";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  MYPAGE_NOTIFICATIONS_PATH,
  MYPAGE_PLAN_PATH,
  MYPAGE_WEAK_YAKU_PATH,
  MY_RECORD_PATH,
} from "@mahjong-scoring/features/routes";

function PlanIcon() {
  return (
    <OutlineIcon className="size-5">
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    </OutlineIcon>
  );
}

/** 「苦手な役」の行のアイコン（的）。この一覧でしか使わない */
function TargetIcon() {
  return (
    <OutlineIcon className="size-5">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </OutlineIcon>
  );
}

const items = [
  { key: "challenges", href: MY_RECORD_PATH, icon: ChartIcon },
  { key: "weakYaku", href: MYPAGE_WEAK_YAKU_PATH, icon: TargetIcon },
  { key: "plan", href: MYPAGE_PLAN_PATH, icon: PlanIcon },
  { key: "notifications", href: MYPAGE_NOTIFICATIONS_PATH, icon: BellIcon },
  { key: "account", href: "/mypage/account", icon: UserIcon },
] as const;

const panelClasses =
  "overflow-hidden rounded-panel border border-panel bg-card";
const rowClasses =
  "flex min-h-24 items-center gap-3 px-4 py-5 sm:gap-4 sm:px-5";

/**
 * マイページ専用のナビゲーション。矢印と行全体の反応で遷移先を示す。
 *
 * 行き先（マイレコード・プラン・通知・アカウント）はどれもマイページの下位
 * ページで、マイページを出している言語ではどれも出している。張る先は
 * 公開状態の表から引き（`resolveNavTargetFor`）、ページの言語のまま移す。
 *
 * @param locale - ページの言語
 */
export function MyPageMenu({ locale }: { readonly locale: SupportedLocale }) {
  const t = useTranslations("mypage");

  return (
    <nav aria-label={t("menuLabel")} className={panelClasses}>
      <ul className="divide-y divide-surface-200">
        {items.map(({ key, href, icon: Icon }) => {
          const featured = key === "challenges";
          return (
            <li key={key}>
              <Link
                href={resolveNavTargetFor(href, locale).href}
                className={`group ${rowClasses} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${featured ? "bg-brand-subtle hover:bg-primary-100 dark:hover:bg-surface-200" : "hover:bg-surface-50"}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${featured ? "bg-card text-brand-subtle-foreground" : "bg-surface-100 text-surface-600"}`}
                >
                  <Icon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold tracking-wide text-foreground sm:text-base">
                    {t(`cards.${key}.title`)}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-surface-500 sm:text-sm">
                    {t(`cards.${key}.summary`)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-surface-400 transition-colors group-hover:text-foreground group-focus-visible:text-foreground"
                >
                  <ChevronRightIcon />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 実表示と同じ項目数・余白を保つ読み込み表示。 */
export function MyPageMenuSkeleton() {
  return (
    <div aria-hidden="true" className={panelClasses}>
      <ul className="divide-y divide-surface-200">
        {items.map(({ key }) => (
          <li key={key} className={rowClasses}>
            <SkeletonBar radius="lg" className="size-11 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex h-5 items-center sm:h-6">
                <SkeletonBar className="h-3.5 w-28" />
              </div>
              <div className="mt-1 flex h-5 items-center sm:h-6">
                <SkeletonBar className="h-3 w-5/6" tone={100} />
              </div>
            </div>
            <SkeletonBar className="size-4 shrink-0" tone={100} />
          </li>
        ))}
      </ul>
    </div>
  );
}
