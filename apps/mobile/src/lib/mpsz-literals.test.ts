import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseExtendedMpsz } from "@mahjong-scoring/core";
import { findMpszLiterals } from "@mahjong-scoring/core/test/mpsz-literals";

/**
 * モバイルのソースに手書きした牌表記が、すべて Extended MPSZ 2.0 として読めることの検査
 *
 * 検査の理由と、web・共有パッケージの分は `apps/web/src/lib/mpsz-literals.test.ts` にある。
 * モバイルの分だけをここに置くのは、web のテストがモバイルのソースを読むと、turbo の
 * キャッシュを正しく保つためにモバイルの変更のたびに web の全テストを回すことになるため。
 */
const SRC = new URL("../", import.meta.url);

const SOURCE_FILES: readonly string[] = readdirSync(SRC, { recursive: true })
  .map((path) => String(path).split("\\").join("/"))
  .filter((path) => /\.(ts|tsx|mts)$/.test(path))
  .sort();

describe("モバイルのソース中の牌表記", () => {
  it("走査でソースを拾えている", () => {
    // 牌表記は 1 件も無いことがあるので、件数ではなく走査したファイルで確かめる
    expect(SOURCE_FILES).toContain("lib/mpsz-literals.test.ts");
    expect(SOURCE_FILES.some((path) => path.endsWith(".tsx"))).toBe(true);
  });

  it("すべて読める", () => {
    const unreadable = SOURCE_FILES.flatMap((path) =>
      findMpszLiterals(readFileSync(new URL(path, SRC), "utf8"))
        .filter((literal) => parseExtendedMpsz(literal).isErr())
        .map((literal) => `${path}: ${literal}`),
    );
    expect(unreadable).toEqual([]);
  });
});
