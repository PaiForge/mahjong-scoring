import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * 色の引き方の検査（ダークで壊れる書き方を止める）
 *
 * 画面の色は外観（ライト / ダーク）に従う。色は `useColors()` / `useTheme()` /
 * `themed()`（`lib/use-theme.ts`）で今の外観のパレットから引き、関数の中では引数で
 * 受けた `Palette` を使う。パレットの表（`PALETTES` / `THEMES`）を直に引くと外観に
 * 追従しない値が作れてしまうので、import できるのは `lib/theme.ts` と
 * `lib/use-theme.ts` だけにする（テストは除く）。
 *
 * 置き換えの規則（web の `dark:` と同じ値に揃える。web の対応ファイルが正）:
 *
 * - 面の白（カード・行・入力欄・ボタン・シート）は `card`。塗り（`action`・`selected`・
 *   `success`・`destructive`・`warning`）の上の白い文字・記号は `*Foreground`
 * - 牌の裏打ち・点棒・トグルのつまみ・画像の下地の白、卓・帯色の塗り・写真・黒い幕の
 *   上の白い文字は外観で変えない（`colors.white` のまま）。面を覆う白い膜は
 *   `withAlpha(colors.card, a)`、黒い幕と影は `rgba(0,0,0,a)` のまま
 * - 卓は `table` / `tableEdge`（`primary800` / `primary900` を直に引かない）。他の
 *   `primary*` はロゴの色で、web が両方の外観で使う箇所だけに残す
 * - 選択中の地は `selected` の塗りに `selectedRing` の縁（枠か `InsetRing`）、上の文字は
 *   `selectedForeground`。選択中を枠・文字で示すときは `selectedRing`
 * - Tailwind 既定の色（`amber*`・`red500`・局所の hex）: 淡い面はダークで同じ色相の 950、
 *   濃い文字はダークで 200 / 300。帯・カテゴリ・順位・ライフの色そのもの（400〜600 の
 *   塗り・枠）は外観で変えない
 * - 濃い灰（`surface600`〜`900`）を地にして明るい文字を載せる組は反転で読めなくなる。
 *   選択中なら `selected`、幕なら黒の `rgba`、それ以外は反転後も読めるか確かめる
 *
 * そのため次の書き方は、外観で分けたか変えない理由のあるファイル（{@link ALLOWED}）
 * にだけ置ける: `colors.white`・`colors.primary<数>`・hex の文字列・`rgba(`・
 * `amber<数>`・`red500`。許可は行ではなくファイルと理由の組で持つ（行番号は編集で
 * 動く）。新しく当たったら、まず上の規則で役割の色に直せないか見る。直せない
 * （外観で変えない・外観で分けた）なら、理由をコードのコメントに書いてから
 * {@link ALLOWED} に足す。許可したファイルが当たらなくなったら許可も消す。
 *
 * `lib/theme.ts`（パレットの定義そのもの）は対象外。コメントは読み飛ばす（コメントの
 * 中の hex は値の説明）。コメントの切り出しは文字列と `//`・`/* *\/` だけを見る簡易な
 * もので、正規表現のリテラルは区別しない。
 */

/** 検査する書き方 */
type Kind = "white" | "primary" | "hex" | "rgba" | "amber" | "red500";

const PATTERNS: Readonly<Record<Kind, RegExp>> = {
  white: /\bcolors\.white\b/,
  primary: /\bcolors\.primary\d+\b/,
  hex: /["'`]#[0-9a-fA-F]{3,8}["'`]/,
  rgba: /\brgba?\(/,
  amber: /\bamber\d+\b/,
  red500: /\bred500\b/,
};

interface Allowance {
  /** 許可する書き方 */
  readonly kinds: readonly Kind[];
  /** 外観で変えない・外観で分けた理由 */
  readonly reason: string;
}

/** `src/` からのパス → 許可 */
const ALLOWED: Readonly<Record<string, Allowance>> = {
  // 帯・卓・写真の上の白（下地が外観で変わらない）
  "dojo/belt-style.ts": {
    kinds: ["white"],
    reason: "帯そのものの色（外観で変えない）の上の文字・紋章",
  },
  "components/belt-pill.tsx": {
    kinds: ["white"],
    reason: "帯色の塗りの上の文字",
  },
  "practice/components/practice-card-visual.tsx": {
    kinds: ["white", "rgba", "amber", "hex"],
    reason:
      "卓の上の白い文字・半透明の白、卓の上の琥珀の小札（web も両方の外観で同じ）",
  },
  "practice/components/practical-practice-card.tsx": {
    kinds: ["white"],
    reason: "卓・写真の上の文字",
  },
  "board/riichi-stick.tsx": {
    kinds: ["white", "rgba"],
    reason: "点棒の白と、卓の上の半透明の白い文字",
  },
  "board/tehai-display.tsx": {
    kinds: ["white", "hex", "rgba"],
    reason: "卓の上の文字（白・黄 #fde047・半透明の白）",
  },
  "board/related-practice-links.tsx": {
    kinds: ["rgba"],
    reason: "卓の上の半透明の白い文字",
  },
  "board/tehai-hand.tsx": {
    kinds: ["rgba"],
    reason: "卓の上の半透明の白い文字",
  },
  "billing/plan-badge.tsx": {
    kinds: ["white", "amber"],
    reason: "VIP の札: ライトは墨の地に白、ダークは紫（vip）の地に琥珀の文字",
  },
  // つまみ・影・幕
  "components/setting-toggle-row.tsx": {
    kinds: ["white", "hex"],
    reason:
      "トグルのつまみの白とその影（shadowColor）の黒。OS のスイッチと同じで外観で変えない",
  },
  "components/confirmation-modal.tsx": {
    kinds: ["rgba"],
    reason: "中身を覆う黒い幕",
  },
  "components/toast.tsx": {
    kinds: ["rgba"],
    reason: "ライトだけの淡い縁（ダークは panel）",
  },
  // 帯色・区別の色・制度の色
  "lib/belt-colors.ts": {
    kinds: ["hex"],
    reason:
      "段級位の帯色の定義（web の Tailwind の色名を hex で写す。外観ごとに持つ）",
  },
  "lessons/lesson-colors.ts": {
    kinds: ["hex"],
    reason:
      "コラムの琥珀（外観ごとに持つ）とセクションの区別の色（外観で変えない）の定義",
  },
  "practice/components/challenge-shell.tsx": {
    kinds: ["red500"],
    reason: "ライフのハートの色そのもの（外観で変えない）",
  },
  // 外観で分けた琥珀（web の dark: と同じ値）
  "components/chip.tsx": {
    kinds: ["amber"],
    reason: "琥珀のチップ。ダークは 950 の地",
  },
  "components/link-row.tsx": {
    kinds: ["amber"],
    reason: "琥珀の行の地。ダークは 950",
  },
  "practice/endless/tenpai-score/wait-cell-grid.tsx": {
    kinds: ["hex", "amber"],
    reason: "待ちのセルの琥珀（地・文字・破線）を外観で分ける",
  },
  "lessons/components/highlight-panel.tsx": {
    kinds: ["hex", "amber"],
    reason: "注目の囲みの琥珀の縁・文字を外観で分ける",
  },
  "preferences/yaku-order-section.tsx": {
    kinds: ["amber"],
    reason: "役の並びの琥珀の印・枠を外観で分ける",
  },
  "practice/quota/practice-entry-quota.tsx": {
    kinds: ["amber"],
    reason: "VIP の地（外観で変えない）の上の琥珀の文字・王冠",
  },
  // primary（ロゴの色）
  "components/button.tsx": {
    kinds: ["primary"],
    reason: "secondary の枠の淡い緑（ライトだけ。ダークは action を透かす）",
  },
  "mypage/score-chart.tsx": {
    kinds: ["primary"],
    reason: "グラフの線・点の緑（web も両方の外観で primary-500）",
  },
  "mypage/activity-chart.tsx": {
    kinds: ["primary"],
    reason: "活動のグラフの緑を外観で分ける（ダークは一段明るい primary500）",
  },
  // その他（他社の決まった色）
  "components/icons/icons.tsx": {
    kinds: ["hex"],
    reason: "Google のロゴの 4 色（ブランドの決まり）",
  },
};

/** パレットの表を import してよいファイル */
const PALETTE_IMPORTERS: readonly string[] = [
  "lib/theme.ts",
  "lib/use-theme.ts",
];

/** 検査の対象外（パレットの定義そのもの） */
const EXCLUDED: readonly string[] = ["lib/theme.ts"];

const SRC = new URL("../", import.meta.url);

const SOURCE_FILES: readonly string[] = readdirSync(SRC, { recursive: true })
  .map((path) => String(path).split("\\").join("/"))
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
  .sort();

function read(path: string): string {
  return readFileSync(new URL(path, SRC), "utf8");
}

/** コメントを空白に置き換える（改行は残すので行番号は変わらない） */
function stripComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i++;
      }
      continue;
    }
    if (char === "/" && next === "*") {
      while (
        i < source.length &&
        !(source[i] === "*" && source[i + 1] === "/")
      ) {
        out += source[i] === "\n" ? "\n" : " ";
        i++;
      }
      out += "  ";
      i += 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      out += char;
      i++;
      while (i < source.length && source[i] !== char) {
        if (source[i] === "\\") {
          out += source.slice(i, i + 2);
          i += 2;
          continue;
        }
        out += source[i];
        i++;
      }
      out += char;
      i++;
      continue;
    }
    out += char;
    i++;
  }
  return out;
}

/** ファイルの中の検査対象の書き方 → 当たった行番号 */
function findUsages(path: string): Partial<Record<Kind, number[]>> {
  const hits: Partial<Record<Kind, number[]>> = {};
  stripComments(read(path))
    .split("\n")
    .forEach((line, index) => {
      for (const [kind, pattern] of Object.entries(PATTERNS) as [
        Kind,
        RegExp,
      ][]) {
        if (pattern.test(line)) (hits[kind] ??= []).push(index + 1);
      }
    });
  return hits;
}

const USAGES = new Map(
  SOURCE_FILES.filter((path) => !EXCLUDED.includes(path)).map((path) => [
    path,
    findUsages(path),
  ]),
);

describe("色の引き方", () => {
  it("src のファイルを読めている", () => {
    expect(SOURCE_FILES).toContain("lib/theme.ts");
    expect(SOURCE_FILES).toContain("lib/use-theme.ts");
  });

  it("PALETTES / THEMES を import するのは lib/theme.ts と lib/use-theme.ts だけ", () => {
    const importers = SOURCE_FILES.filter((path) =>
      /import\s*(?:type\s*)?\{[^}]*\b(?:PALETTES|THEMES)\b[^}]*\}\s*from/.test(
        stripComments(read(path)),
      ),
    );
    expect(
      importers.filter((path) => !PALETTE_IMPORTERS.includes(path)),
    ).toEqual([]);
  });

  it("白・primary・hex・rgba・Tailwind 既定の色を直に書くのは許可したファイルだけ", () => {
    const violations = [...USAGES].flatMap(([path, hits]) =>
      (Object.entries(hits) as [Kind, number[]][])
        .filter(([kind]) => !ALLOWED[path]?.kinds.includes(kind))
        .map(([kind, lines]) => `${path}:${lines.join(",")} (${kind})`),
    );
    expect(violations).toEqual([]);
  });

  it("許可は今も当たる書き方だけに残す（直したら許可も消す）", () => {
    const stale = Object.entries(ALLOWED).flatMap(([path, { kinds }]) => {
      const hits = USAGES.get(path);
      if (hits === undefined) return [`${path}（ファイルが無い）`];
      return kinds
        .filter((kind) => hits[kind] === undefined)
        .map((kind) => `${path} (${kind})`);
    });
    expect(stale).toEqual([]);
  });

  it("許可には理由がある", () => {
    for (const { reason } of Object.values(ALLOWED)) {
      expect(reason.trim()).not.toBe("");
    }
  });
});
