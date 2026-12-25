"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";

import { adminPageTitleKey } from "../_lib/page-titles";

/**
 * 上端の帯に出すページ見出し（h2）
 *
 * セクション全体の見出し（h1「管理画面」）はサイドバーが持つため、ページ単位の
 * 見出しは h2 とする。
 *
 * @design 各ページが描かず、URL から引く
 * 帯はレイアウトにあり、ページの中身からは描けない。ページ名はルートごとに
 * 決まっているので URL から引けば、初期 HTML に載り、loading.tsx の間も
 * プレースホルダ無しで本物が出る。データで決まる名前（ユーザー名等）は
 * 帯に出さず、本文の `AdminRecordName` が持つ。
 */
export function AdminTopbarTitle() {
  const t = useTranslations("admin");
  const key = adminPageTitleKey(usePathname());
  if (!key) return null;
  return <h2 className="text-lg font-medium text-surface-900">{t(key)}</h2>;
}
