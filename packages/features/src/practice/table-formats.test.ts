import { describe, expect, it } from "vitest";

import { practiceMenuBySlug } from "../practice-menu-types";
import { practicePlayHref } from "../routes";
import { listedPracticeMenus } from "./catalog";
import {
  listedPracticeMenusFor,
  practiceSupportsTableFormat,
} from "./table-formats";

describe("listedPracticeMenusFor", () => {
  it("四麻は一覧のすべての練習を同じ順で並べる", () => {
    expect(listedPracticeMenusFor("yonma")).toEqual(listedPracticeMenus());
  });

  it("三麻は三麻で出題できる練習だけを、四麻の一覧と同じ順で並べる", () => {
    const sanma = listedPracticeMenusFor("sanma").map((menu) => menu.slug);
    expect(sanma.length).toBeGreaterThan(0);
    expect(sanma).toEqual(
      listedPracticeMenus()
        .map((menu) => menu.slug)
        .filter((slug) => practiceMenuBySlug(slug).supportsSanma),
    );
  });

  it("三麻の一覧に並ぶ練習は、三麻を渡すと URL に対局の形式が付く", () => {
    for (const { slug } of listedPracticeMenusFor("sanma")) {
      expect(practicePlayHref(slug, undefined, "tenhou")).toContain(
        "table=sanma-tenhou",
      );
    }
  });

  it("昇級試験は三麻の対象にならない", () => {
    expect(practiceSupportsTableFormat("mangan-exam", "sanma")).toBe(false);
    expect(practiceSupportsTableFormat("mangan-exam", "yonma")).toBe(true);
  });
});
