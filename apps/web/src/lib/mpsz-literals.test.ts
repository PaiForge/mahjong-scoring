import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { parseExtendedMpsz } from "@mahjong-scoring/core";
import { findMpszLiterals } from "@mahjong-scoring/core/test/mpsz-literals";

/**
 * 手書きの牌表記がすべて Extended MPSZ 2.0 として読めることの検査
 *
 * 例示の手牌・教本の出題・テストの保存データ・シードなど、牌をソースに
 * 文字列で書いている箇所はコンパイラでは検査されない。表記の版が上がると
 * 古い書き方（方向注釈の無い副露 `[123m]` など）が静かに読めなくなり、
 * 画面では手牌が消えるだけになる。そこでワークスペースのソースを走査し、
 * 牌表記に見える文字列（引用符・バッククォートで囲まれた、数字で始まり
 * サフィックスを含む MPSZ の文字だけの並び）を集めて、すべてを
 * riichi-mahjong の `parseExtendedMpsz` に通す。コメント中の例示も対象。
 *
 * `apps/mobile` の分は同じ名前のテストがモバイル側にある。turbo のキャッシュのキーに
 * 入るのは自分と依存パッケージのソースだけなので、ここで読むとモバイルだけの変更では
 * 回し直されない。
 */
const REPO_ROOT = resolve(__dirname, "../../../..");

/** 走査するディレクトリ（リポジトリルートからの相対パス） */
const SOURCE_DIRS = [
  "packages/core/src",
  "packages/features/src",
  "apps/web/src",
  "apps/web/scripts",
];

/**
 * 意図して不正な表記を書いているファイル。追加するときは理由を書くこと。
 */
const EXCLUDED_FILES: ReadonlyMap<string, string> = new Map([
  [
    "apps/web/src/app/admin/ads/_lib/__tests__/validation.test.ts",
    "広告の手牌の入力検証のテスト。拒否する表記を入力に使う",
  ],
  [
    "packages/features/src/results/parse-question-tiles.test.ts",
    "1.x の表記を読み捨てることのテスト",
  ],
  [
    "packages/core/src/problem/archive/draft.test.ts",
    "手で入力した問題の下書きの検証のテスト。読めない表記を入力に使う",
  ],
  [
    "packages/core/src/problem/score/mpsz-serializer.ts",
    "受け付けない旧表記をコメントで例示している",
  ],
]);

function* walkSourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkSourceFiles(path);
    else if (/\.(ts|tsx|mts)$/.test(entry.name)) yield path;
  }
}

/** 走査対象のファイルから牌表記を集める（ファイル・文字列の組） */
function collectMpszLiterals(): readonly (readonly [string, string])[] {
  const literals: (readonly [string, string])[] = [];
  for (const dir of SOURCE_DIRS) {
    for (const path of walkSourceFiles(join(REPO_ROOT, dir))) {
      const file = relative(REPO_ROOT, path);
      if (EXCLUDED_FILES.has(file) || file.endsWith("mpsz-literals.test.ts")) {
        continue;
      }
      for (const literal of findMpszLiterals(readFileSync(path, "utf8"))) {
        literals.push([file, literal]);
      }
    }
  }
  return literals;
}

const LITERALS = collectMpszLiterals();

describe("ソース中の牌表記", () => {
  it("走査で牌表記を拾えている", () => {
    // 走査のパターンが壊れて 0 件になると、下の検査が素通りになる
    expect(LITERALS.length).toBeGreaterThan(100);
    expect(LITERALS.map(([, literal]) => literal)).toContain(
      "234m22m567p46s[5=55z]",
    );
  });

  it.each(LITERALS)("%s: %s", (_file, literal) => {
    const result = parseExtendedMpsz(literal);
    expect(result.isOk() ? "ok" : result.error.message).toBe("ok");
  });

  it("除外したファイルが実在する", () => {
    for (const file of EXCLUDED_FILES.keys()) {
      expect(() => readFileSync(join(REPO_ROOT, file))).not.toThrow();
    }
  });
});
