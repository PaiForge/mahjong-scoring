"use client";

import { useState } from "react";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { usePathname } from "next/navigation";

import { FOCUS_RING_CLASSES } from "@/app/_components/_lib/link-classes";
import { isSessionRoute } from "@/app/_components/_lib/session-routes";
import { useIsClient } from "@/app/_hooks/use-is-client";
import { stripLocalePrefix } from "@/i18n/public-path";
import { safeLocalStorage } from "@/lib/safe-storage";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

import { buttonClasses } from "../_lib/button-classes";
import { XMarkIcon } from "../icons/x-mark-icon";
import { resolveAppStoreUrl } from "./_lib/app-store-target";
import { BANNER_DISMISSED_AT_KEY, isBannerDue } from "./_lib/banner-dismissal";

/**
 * ページ上端のアプリ入手バナー
 * アプリ入手バナー
 *
 * スマホで開いた人に、ヘッダーの上の細い帯でアプリを案内する（アイコン・
 * アプリ名・「入手」・×）。行き先はストアのページで、どの端末に出すかは
 * `resolveAppStoreUrl` が決める（いまは iPhone だけ。Android 版を出したら
 * そこに 1 行足すとこの帯も Android に出る）。
 *
 * @design iOS の Smart App Banner（`apple-itunes-app`）を使わず自前で描く
 * Smart App Banner は iOS の Safari にしか出ず、iPhone の Chrome・Firefox・
 * LINE や X のアプリ内ブラウザでは何も出ない。Android にも同じ仕組みは無い。
 * 端末とブラウザを問わず同じ帯を出し、Android 版もここに載せるため自前に
 * 揃えた。両方を出すと Safari で帯が二重になるので、meta タグは置かない。
 * 代わりに失ったもの: アプリが入っている人への「開く」（web からはアプリが
 * 入っているかを知る手段が無い）。そのため「入手」だけを出す。
 *
 * @design ブラウザ側で判定して描く
 * ページは静的に生成し、サーバーで UA を読まない（読むと全ページが動的に
 * なる）。サーバーとハイドレーションまでは何も描かず、その後に UA と
 * 閉じた記録を見て出す。帯の分だけ本文が下へずれる（CLS）が、上端の 1 行に
 * 収まり、iOS のブラウザは CrUX（Chrome の実測）の対象外なので、いまの
 * 実測の指標には響かない。Android に出し始めたら CLS を見直す。
 *
 * @design 閉じたら 30 日出さない
 * 記録は端末の localStorage（`BANNER_SNOOZE_MS`）。読み書きできない環境では
 * 閉じた記録が残らず、ページを開くたびに出る。
 *
 * 解答中の画面（`isSessionRoute`）には出さない。上端を押し下げて盤面を
 * 動かすため。
 */
export function AppInstallBanner() {
  const isClient = useIsClient();
  const pathname = stripLocalePrefix(usePathname());
  if (!isClient || isSessionRoute(pathname)) return undefined;
  return <AppInstallBannerBody />;
}

/** 端末と閉じた記録を見て、出すときだけ帯を描く（クライアントでだけ描く） */
function AppInstallBannerBody() {
  const t = useTranslations("appDownload.banner");
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  // 端末と閉じた記録は表示中に変わらないので、描き始めに 1 度だけ読む
  const [isDue, setIsDue] = useState(() =>
    isBannerDue(safeLocalStorage.getItem(BANNER_DISMISSED_AT_KEY), Date.now()),
  );
  const [storeUrl] = useState(() =>
    resolveAppStoreUrl(navigator.userAgent, locale),
  );

  if (!isDue || storeUrl === undefined) return undefined;

  const dismiss = () => {
    safeLocalStorage.setItem(BANNER_DISMISSED_AT_KEY, String(Date.now()));
    setIsDue(false);
  };

  return (
    <aside
      aria-label={t("label")}
      className="flex items-center gap-2 border-b border-panel bg-card py-2 pr-4 pl-1.5"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("close")}
        className={`shrink-0 rounded-lg p-1.5 text-surface-500 transition-colors hover:bg-surface-100 hover:text-surface-900 ${FOCUS_RING_CLASSES}`}
      >
        <XMarkIcon className="size-5" />
      </button>
      {/* 装飾。アプリ名は隣の文字が持つ */}
      <Image
        src="/app-icon.png"
        alt=""
        width={44}
        height={44}
        className="size-11 shrink-0 rounded-[22%] border border-panel"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{t("title")}</p>
        <p className="truncate text-xs text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>
      <a
        href={storeUrl}
        className={`shrink-0 ${buttonClasses({ size: "sm" })}`}
      >
        {t("get")}
      </a>
    </aside>
  );
}
