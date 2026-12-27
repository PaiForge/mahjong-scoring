/**
 * 独自の規則（`local/*`）と、Oxlint の外から足した規則を、実際の設定で Oxlint を動かして確かめる
 *
 * `jsPlugins` は alpha なので、Oxlint の更新で規則が黙って動かなくなりうる。また、後の override が
 * 同じ規則を置き換えても何も知らされない。規則ごとに、検出する・例外では黙る・抑制コメントが
 * 効く（未使用と報告されない）ことを見る。
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { after, before, describe, it } from "node:test";
import { fileURLToPath, URL } from "node:url";

import config from "../index.js";
import localPlugin from "../local-plugin.js";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const OXLINT = path.join(
  path.dirname(createRequire(import.meta.url).resolve("oxlint/package.json")),
  "bin/oxlint",
);

const WEB = "apps/web/src/";
const MOBILE = "apps/mobile/src/";
const FEATURES = "packages/features/src/";
const CORE = "packages/core/src/";

const SPEC = `// 手順は SPEC-foo.md を見る\nexport const a = 1;\n`;
const SPEC_URL = `// https://example.com/x/SPEC.md\nexport const a = 1;\n`;
const LOCALE_LITERAL = `export const a = "/en/lessons";\n`;
const LOCALE_TEMPLATE = "export const a = (p: string) => `/en${p}`;\n";
const LOCALE_OTHER = `export const a = "/entry";\n`;
const JSX_TEXT = `export const A = () => <p>牌</p>;\n`;
const JSX_ATTRIBUTE = `export const A = () => <p title="牌" />;\n`;
const JSX_EXPRESSION = `export const A = () => <p>{"牌"}</p>;\n`;
const JSX_ENGLISH = `export const A = () => <p title="x">tile</p>;\n`;
const STACK = `import { Stack } from "expo-router";\nexport const A = () => (\n  <Stack.Screen />\n);\n`;
const STACK_DEEP = `import { Stack } from "expo-router";\nexport const A = () => (\n  <Stack.Toolbar.Button />\n);\n`;
const LIVE_REGION = `export const A = () => <p accessibilityLiveRegion="polite" />;\n`;
const HIDDEN_IOS = `export const A = () => <p accessibilityElementsHidden />;\n`;
const HIDDEN_ANDROID = `export const A = () => <p importantForAccessibility="no" />;\n`;
const SPREAD_PROPS = `export const A = (p: object) => <p {...p} />;\n`;
const SIGN_UP = `import { client } from "./client";\nexport const a = client.auth.signUp;\n`;
const SIGN_IN = `import { client } from "./client";\nexport const a = client.auth.signIn;\n`;
const WINDOW_HOOK = `import { useWindowDimensions } from "react-native";\nexport const a = useWindowDimensions;\n`;
const WINDOW_API = `import { Dimensions } from "react-native";\nexport const a = Dimensions;\n`;
const WINDOW_NONE = `import { View } from "react-native";\nexport const a = View;\n`;
const LAYOUT = `import { useLayoutClass } from "../layout";\nexport const a = useLayoutClass;\n`;
const LAYOUT_DEEP = `import { sessionLayoutFor } from "../../layout/session-layout";\nexport const a = sessionLayoutFor;\n`;
const LAYOUT_WIDTH = `import { useContentWidth } from "../layout";\nexport const a = useContentWidth;\n`;
const SORT = `export const a = [2, 1].sort((x, y) => x - y);\n`;
const TO_SORTED = `export const a = [2, 1].toSorted((x, y) => y - x);\n`;
const SORT_BY_KEY = `export const a = [{ n: 1 }].sort((x, y) => x.n - y.n);\n`;
const UNDECLARED_ENV = `export const a = process.env.NOT_DECLARED_IN_TURBO;\n`;
const DECLARED_ENV = `export const a = process.env.CRON_SECRET;\n`;
const HAI = `import { Hai } from "@pai-forge/mahjong-react-ui";\nexport const a = Hai;\n`;
const HAPTICS = `import * as Haptics from "expo-haptics";\nexport const a = Haptics;\n`;
const REACT_VALUE = `import { useState } from "react";\nexport const a = useState;\n`;
const REACT_TYPE = `import type { FC } from "react";\nexport type A = FC;\n`;
const BRAND_UI = `import { B } from "@/app/[locale]/(user)/_components/b";\nexport const a = B;\n`;
const GROUP_BY = `export const a = Object.groupBy([1], String);\n`;

const RESTRICTED = "no-restricted-imports";

/** [ファイル, コード, 報告される規則] */
const CASES = [
  [`${WEB}a.ts`, SPEC, ["local/no-spec-file-reference"]],
  [`${CORE}a.mts`, SPEC, ["local/no-spec-file-reference"]],
  ["scripts/a.mjs", SPEC, ["local/no-spec-file-reference"]],
  [`${WEB}a.ts`, SPEC_URL, []],

  [`${WEB}a.ts`, LOCALE_LITERAL, ["local/no-hand-written-locale-prefix"]],
  [`${WEB}a.ts`, LOCALE_TEMPLATE, ["local/no-hand-written-locale-prefix"]],
  [`${FEATURES}a.ts`, LOCALE_LITERAL, ["local/no-hand-written-locale-prefix"]],
  [`${WEB}a.ts`, LOCALE_OTHER, []],
  [`${WEB}i18n/a.ts`, LOCALE_LITERAL, []],
  [`${WEB}proxy.ts`, LOCALE_LITERAL, []],
  [`${WEB}test/a.ts`, LOCALE_LITERAL, []],
  [`${WEB}a.test.ts`, LOCALE_LITERAL, []],
  [`${WEB}__tests__/a.ts`, LOCALE_LITERAL, []],
  [`${FEATURES}i18n/a.ts`, LOCALE_LITERAL, []],

  [`${WEB}a.tsx`, JSX_TEXT, ["local/no-japanese-in-jsx"]],
  [`${WEB}a.tsx`, JSX_ATTRIBUTE, ["local/no-japanese-in-jsx"]],
  [`${MOBILE}a.tsx`, JSX_EXPRESSION, ["local/no-japanese-in-jsx"]],
  [`${WEB}a.tsx`, JSX_ENGLISH, []],
  [`${WEB}app/global-error.tsx`, JSX_TEXT, []],
  [`${WEB}a.test.tsx`, JSX_TEXT, []],

  [`${MOBILE}app/a.tsx`, STACK, ["local/no-direct-stack-element"]],
  [`${MOBILE}app/a.tsx`, STACK_DEEP, ["local/no-direct-stack-element"]],
  [`${MOBILE}app/(tabs)/_layout.tsx`, STACK, []],
  [`${MOBILE}components/screen.tsx`, STACK, []],

  [`${MOBILE}a.tsx`, LIVE_REGION, ["local/no-one-sided-accessibility-prop"]],
  [`${MOBILE}a.tsx`, HIDDEN_IOS, ["local/no-one-sided-accessibility-prop"]],
  [`${MOBILE}a.tsx`, HIDDEN_ANDROID, ["local/no-one-sided-accessibility-prop"]],
  [`${MOBILE}a.tsx`, SPREAD_PROPS, []],
  [`${WEB}a.tsx`, LIVE_REGION, []],

  [`${WEB}a.ts`, SIGN_UP, ["local/no-direct-auth-sign-up"]],
  [`${MOBILE}a.ts`, SIGN_UP, ["local/no-direct-auth-sign-up"]],
  [`${WEB}a.ts`, SIGN_IN, []],
  [`${WEB}lib/users/email-sign-up.ts`, SIGN_UP, []],
  [`${WEB}a.test.ts`, SIGN_UP, []],

  [`${MOBILE}a.ts`, WINDOW_HOOK, ["local/no-window-size"]],
  [`${MOBILE}a.ts`, WINDOW_API, ["local/no-window-size"]],
  [`${MOBILE}a.ts`, WINDOW_NONE, []],
  [`${MOBILE}layout/a.ts`, WINDOW_HOOK, []],
  [`${MOBILE}components/bottom-sheet.tsx`, WINDOW_HOOK, []],

  [`${MOBILE}app/a.tsx`, LAYOUT, ["local/no-layout-class"]],
  [`${MOBILE}app/a.tsx`, LAYOUT_DEEP, ["local/no-layout-class"]],
  [`${MOBILE}app/a.tsx`, LAYOUT_WIDTH, []],
  [`${MOBILE}layout/a.ts`, LAYOUT, []],
  [`${MOBILE}components/a.tsx`, LAYOUT, []],
  [`${MOBILE}app/a.test.tsx`, LAYOUT, []],

  [`${CORE}a.ts`, SORT, ["local/no-subtraction-comparator"]],
  [`${WEB}a.ts`, TO_SORTED, ["local/no-subtraction-comparator"]],
  [`${CORE}a.ts`, SORT_BY_KEY, []],

  [`${WEB}a.ts`, UNDECLARED_ENV, ["turbo/no-undeclared-env-vars"]],
  [`${WEB}a.ts`, DECLARED_ENV, []],

  // import の制限は、掛ける範囲ごとに 1 項目ずつある（重ねると後が前を置き換える）
  [`${WEB}app/[locale]/(user)/a.tsx`, HAI, [RESTRICTED]],
  [`${WEB}app/[locale]/(user)/_components/locale-hai.tsx`, HAI, []],
  [`${WEB}app/admin/a.tsx`, HAI, []],
  [`${WEB}app/admin/a.tsx`, BRAND_UI, [RESTRICTED]],
  [`${WEB}app/_components/a.tsx`, BRAND_UI, [RESTRICTED]],
  [`${MOBILE}a.tsx`, HAI, [RESTRICTED]],
  [`${MOBILE}a.tsx`, HAPTICS, [RESTRICTED]],
  [`${MOBILE}components/locale-hai.tsx`, HAI, []],
  [`${MOBILE}lib/haptics.ts`, HAPTICS, []],
  [`${MOBILE}lib/haptics.ts`, HAI, [RESTRICTED]],
  [`${FEATURES}a.ts`, REACT_VALUE, [RESTRICTED]],
  [`${FEATURES}a.ts`, REACT_TYPE, []],
  [`${FEATURES}use-a.ts`, REACT_VALUE, []],

  // 比較関数の禁止と Hermes の禁止は同じファイルに掛かり、両方が報告される
  [
    `${CORE}a.ts`,
    TO_SORTED,
    ["local/no-subtraction-comparator", "no-restricted-properties"],
  ],
  [`${MOBILE}a.ts`, GROUP_BY, ["no-restricted-properties"]],
  [`${WEB}a.ts`, GROUP_BY, []],
];

/** [ファイル, 抑制する規則, 抑制の対象になる行の前まで, 対象の行から後ろ] */
const DISABLE_CASES = [
  [`${WEB}a.ts`, "local/no-spec-file-reference", "", SPEC],
  [`${WEB}a.ts`, "local/no-hand-written-locale-prefix", "", LOCALE_LITERAL],
  [`${WEB}a.tsx`, "local/no-japanese-in-jsx", "", JSX_TEXT],
  [
    `${MOBILE}a.tsx`,
    "local/no-direct-stack-element",
    ...splitBefore(STACK, "  <Stack"),
  ],
  [`${MOBILE}a.tsx`, "local/no-one-sided-accessibility-prop", "", LIVE_REGION],
  [
    `${WEB}a.ts`,
    "local/no-direct-auth-sign-up",
    ...splitBefore(SIGN_UP, "export"),
  ],
  [`${MOBILE}a.ts`, "local/no-window-size", "", WINDOW_HOOK],
  [`${MOBILE}app/a.tsx`, "local/no-layout-class", "", LAYOUT],
  [`${CORE}a.ts`, "local/no-subtraction-comparator", "", SORT],
  [`${WEB}a.ts`, "turbo/no-undeclared-env-vars", "", UNDECLARED_ENV],
];

function splitBefore(code, marker) {
  const at = code.indexOf(marker);
  return [code.slice(0, at), code.slice(at)];
}

const ALL_CASES = [
  ...CASES.map(([file, code, expected]) => ({
    file,
    code,
    expected,
    title: `${file}: ${expected.join(" と ") || "何も"} を報告する（${code.split("\n")[0]}）`,
  })),
  ...DISABLE_CASES.map(([file, rule, head, tail]) => ({
    file,
    code: `${head}// oxlint-disable-next-line ${rule} -- テスト\n${tail}`,
    expected: [],
    title: `${file}: ${rule} の抑制が効く`,
  })),
];

/** 同じパスが重ならない組に分け、Oxlint の起動を組ごとに 1 回で済ませる */
function intoTrees(cases) {
  const trees = [];
  for (const testCase of cases) {
    let tree = trees.find((t) => !t.has(testCase.file));
    if (!tree) trees.push((tree = new Map()));
    tree.set(testCase.file, testCase);
  }
  return trees;
}

/**
 * リポジトリと同じ配置で `dir` に書き出し、実際の設定で Oxlint を動かす
 *
 * glob は設定ファイルの場所からの相対なので、実物を re-export する設定を `dir` に置く。
 *
 * @returns {Promise<Map<string, string[]>>} ファイルごとの、報告された規則（構文エラーと未使用の
 *   抑制はその文言）
 */
async function lintTree(dir, tree) {
  for (const { file, code } of tree.values()) {
    await mkdir(path.join(dir, path.dirname(file)), { recursive: true });
    await writeFile(path.join(dir, file), code);
  }
  await writeFile(
    path.join(dir, "oxlint.config.mts"),
    `export { default } from ${JSON.stringify(path.join(ROOT, "oxlint.config.mts"))};\n`,
  );
  // turbo の規則は、宣言済みの環境変数をここから読む
  await copyFile(path.join(ROOT, "turbo.json"), path.join(dir, "turbo.json"));
  await writeFile(path.join(dir, "package.json"), `{"name":"fixture"}\n`);

  const stdout = await new Promise((resolve) => {
    // 何か報告すると終了コードが 1 になるので、error は見ない
    execFile(
      process.execPath,
      [OXLINT, "-c", "oxlint.config.mts", "-f", "json"],
      { cwd: dir, maxBuffer: 16 * 1024 * 1024 },
      (_error, out, stderr) => resolve(out || stderr),
    );
  });
  const report = JSON.parse(stdout);
  assert.equal(
    report.number_of_files,
    tree.size + 1,
    "例のファイルがすべて lint される",
  );
  const found = new Map([...tree.keys()].map((file) => [file, new Set()]));
  for (const { filename, code, message } of report.diagnostics) {
    const [, plugin, rule] = /^([\w-]+)\((.+)\)$/.exec(code ?? "") ?? [];
    const name = plugin === "eslint" ? rule : `${plugin}/${rule}`;
    found.get(filename)?.add(rule ? name : message);
  }
  return new Map([...found].map(([file, set]) => [file, [...set].sort()]));
}

describe("ルートの設定で動かした規則", () => {
  let dir;
  const results = new Map();

  before(async () => {
    dir = await realpath(await mkdtemp(path.join(tmpdir(), "lint-config-")));
    await Promise.all(
      intoTrees(ALL_CASES).map(async (tree, i) => {
        const found = await lintTree(path.join(dir, String(i)), tree);
        for (const [file, testCase] of tree) {
          results.set(testCase, found.get(file));
        }
      }),
    );
  });
  after(() => rm(dir, { recursive: true, force: true }));

  for (const testCase of ALL_CASES) {
    it(testCase.title, () => {
      const found = results.get(testCase);
      // 例のコードは、見たい規則のほかに Hermes の禁止（core の toSorted 等）にも当たりうる。
      // その組み合わせも expected に書く
      assert.deepEqual(found, [...testCase.expected].sort());
    });
  }
});

describe("例の漏れ", () => {
  const rules = Object.keys(localPlugin.rules).map((name) => `local/${name}`);

  it("独自の規則はすべて設定で有効になっている", () => {
    const enabled = new Set(
      config.overrides.flatMap(({ rules: r }) => Object.keys(r ?? {})),
    );
    assert.deepEqual(
      rules.filter((rule) => !enabled.has(rule)),
      [],
    );
  });

  it("独自の規則はすべて、検出の例と抑制の例を持つ", () => {
    const detected = new Set(CASES.flatMap(([, , expected]) => expected));
    const disabled = new Set(DISABLE_CASES.map(([, rule]) => rule));
    assert.deepEqual(
      rules.filter((rule) => !detected.has(rule) || !disabled.has(rule)),
      [],
    );
  });
});
