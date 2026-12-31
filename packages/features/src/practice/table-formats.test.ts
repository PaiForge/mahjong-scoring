import { describe, expect, it } from "vitest";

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
    const sanma = listedPracticeMenusFor("sanma");
    expect(sanma).toEqual(
      listedPracticeMenus().filter((menu) =>
        practiceSupportsTableFormat(menu.slug, "sanma"),
      ),
    );
  });

  it("昇級試験は三麻の対象にならない", () => {
    expect(practiceSupportsTableFormat("mangan-exam", "sanma")).toBe(false);
    expect(practiceSupportsTableFormat("mangan-exam", "yonma")).toBe(true);
  });
});
