"use client";

import { useTranslations } from "next-intl";

import { BrandLogo } from "@/app/_components/brand-logo";
import { useTableMode } from "@/app/_hooks/use-table-mode";

/**
 * ヘッダーのロゴと、三麻のあいだだけ付ける「三麻」の札
 * ヘッダーのロゴ
 *
 * どの画面にいても今のモードが分かるようにする。四麻は既定なので何も足さない。
 *
 * 札は押せる見た目にしない。ロゴのリンク（ホーム）の中に置き、押せば切り替えのある
 * ホームへ着く。
 *
 * @design ロゴの色や図柄は変えない
 * 四麻と三麻でロゴを描き分ける案は、並べて見ない限りどちらのロゴか分からない。
 * 言葉で書いた札なら、初めて見る人にも伝わる。
 *
 * スマホの幅では若葉のマークを隠して札の場所を空ける。マークは装飾で、サイト名と札の
 * どちらよりも先に降ろせる（`BrandLogo` の TSDoc）。
 */
export function HeaderBrand() {
  const t = useTranslations("common");
  const isSanma = useTableMode().tableFormat === "sanma";

  return (
    <>
      <BrandLogo size="md" compactOnPhone={isSanma} />
      {isSanma && (
        <span className="ml-1.5 rounded-md bg-selected px-1.5 py-0.5 text-xs font-bold whitespace-nowrap text-selected-foreground ring-1 ring-inset ring-selected-ring">
          {t("sanma.badge")}
        </span>
      )}
    </>
  );
}
