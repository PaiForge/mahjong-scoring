import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { collectPages } from "@/test/collect-pages";

import { ADMIN_PAGE_TITLES, adminPageTitleKey } from "./page-titles";

const APP_DIR = resolve(import.meta.dirname, "../..");

describe("管理画面のページ名", () => {
  it("すべてのページが名前を持ち、無いページの名前を残さない", () => {
    const routes = [...collectPages(APP_DIR).keys()].filter(
      (route) => route === "/admin" || route.startsWith("/admin/"),
    );
    expect(ADMIN_PAGE_TITLES.map(({ route }) => route).sort()).toEqual(
      routes.sort(),
    );
  });

  it("動的なルートは実際の URL から引ける", () => {
    expect(adminPageTitleKey("/admin/users/abc")).toBe("userDetail.title");
    expect(adminPageTitleKey("/admin/ads/abc/edit")).toBe("ads.editTitle");
  });

  it("静的なルートを動的なルートより優先する", () => {
    expect(adminPageTitleKey("/admin/ads/new")).toBe("ads.createTitle");
  });

  it("どのページにも当たらなければ undefined", () => {
    expect(adminPageTitleKey("/admin/unknown")).toBeUndefined();
  });
});
