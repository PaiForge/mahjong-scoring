/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { listSourceFiles } from "@/test/list-source-files";

/**
 * ユーザー向け画面の色の使い方の検査（ダークモードの取りこぼしを止める）
 *
 * ダークは `<html data-theme="dark">` の下で、役割のトークン（`card`・`action`・
 * `selected` 等）の値を `globals.css` で差し替えて実現している。Tailwind 既定の色や
 * 白・黒の直書きはこの差し替えに乗らないので、ダークで白い面が浮いたり、暗い地に
 * 濃い文字が沈んだりする。それをソースの走査で見つける。
 *
 * 白の扱い: `bg-white` は「面」（カード・行・入力欄・ボタン・メニュー）なら
 * `bg-card`（入力欄は `bg-input`）、`text-white` は載る地の `*-foreground`
 * （`action-foreground`・`selected-foreground`・`success-foreground` 等）へ置き換える。
 * 牌の裏打ち・点棒・QR コード・トグルのつまみ・卓や帯の塗りの上の文字は白のまま
 * にする。`--color-white` 自体をダークで上書きしないのは、濃い地（卓・帯・写真・幕）
 * に載せた白い文字まで一緒に暗くなり読めなくなるため。白が要る所はクラスごとに
 * 意味を判断し、白のまま残すものは下の許可リストに理由と一緒に載せる。
 *
 * 判定:
 * - 対象は `app/[locale]/**` と `app/_components/**` の `.ts` / `.tsx`（テストを除く）。
 *   管理画面（`app/admin`）はライトのままの別のビジュアル言語なので対象外
 * - 行を空白・引用符・括弧などで区切ったクラスのトークンごとに、規則の色に当たるかを見る
 * - 同じ行に `dark:` を持つ行は、ダークの値を添えた行として除く
 * - コメントの中の記述は描画されないので除く
 * - 選択中の塗り `bg-selected` は、同じ行に輪（`ring-selected-ring` /
 *   `border-selected-ring`）を持てば正しい形として除く。ダークの `selected` は
 *   地との差が小さく、輪で選択中を示すため
 * - 残ったトークンが許可リスト（ファイルとクラスの組）に無ければ違反
 *
 * `selected` の検索を `(bg|border|ring|text)-selected\b` にしないのは、`\b` が `-` の
 * 前で切れて、直した後の `text-selected-foreground`・`border-selected-ring`・
 * `ring-selected-ring`・`bg-selected-subtle` まで当たるため。後ろに `-` や英数字が
 * 続かないこと（`(?![-\w])`）を条件にする。
 */

const APP_DIR = dirname(fileURLToPath(import.meta.url));
const SCAN_DIRS = ["[locale]", "_components"] as const;

/** 置き換えの規則の対象になる色（`selected` は後ろが続かない形だけ） */
const RULE_PATTERN = new RegExp(
  [
    String.raw`bg-white`,
    String.raw`text-white`,
    String.raw`bg-black`,
    String.raw`-primary-[0-9]+`,
    String.raw`-(?:amber|orange|blue|yellow|green|red|stone|sky|violet|purple|emerald|rose|pink|indigo|teal|cyan|lime|gray|slate|zinc|neutral)-[0-9]+`,
    String.raw`(?:bg|border|ring|text)-selected(?![-\w])`,
    String.raw`bg-surface-(?:600|700|800|900)`,
    String.raw`text-surface-(?:50|100|200|300)\b`,
  ].join("|"),
);

/** 選択中の塗りが輪を伴うか（ダークで選択中を輪で示す正しい形） */
const SELECTED_FILL = /^(?:[\w-]+:)*bg-selected$/;
const SELECTED_RING = /(?:ring|border)-selected-ring/;

/** クラスのトークンの区切り（空白・引用符・テンプレートの式・関数の括弧・区切り記号） */
const TOKEN_SEPARATOR = /[\s"'`{}()$,;]+/;

interface AllowedColor {
  /** `app/` からの相対パス */
  readonly file: string;
  /** そのファイルで許すクラス（variant 込みのトークンそのまま） */
  readonly classes: readonly string[];
  readonly reason: string;
}

const U = "[locale]/(user)/_components";
const P = "[locale]/(user)/(public)";
const PRACTICE = `${P}/practice/_components`;

/**
 * 規則の色を意図して残している箇所
 *
 * 卓・帯・写真・幕のように地がダークでも反転しないもの、牌や点棒やつまみのように
 * 白そのものが物の色であるもの、ロゴ・見出しの縦線・カテゴリや帯の塗りのように
 * 色そのものが記号であるものに限る。面や文字の色を足すときは、ここに載せる前に
 * 役割のトークンか `dark:` を検討する。
 */
const ALLOWED: readonly AllowedColor[] = [
  // 幕（ダークでも黒の半透明で地を沈める）
  {
    file: "_components/modal-shell.tsx",
    classes: ["bg-black/50"],
    reason: "モーダルの幕",
  },
  {
    file: `${U}/board-overlay.tsx`,
    classes: ["bg-black/30"],
    reason: "盤面の幕",
  },
  {
    file: "[locale]/(user)/(protected)/(confirmed)/mypage/profile/edit/_components/avatar-upload.tsx",
    classes: ["bg-black/40"],
    reason: "写真の上の幕",
  },
  // 見出しの縦線・ブランドの帯
  {
    file: `${U}/section-title.tsx`,
    classes: ["bg-primary-600"],
    reason: "見出しの縦線",
  },
  {
    file: `${P}/(home)/_components/hero-section.tsx`,
    classes: [
      "from-primary-500",
      "to-primary-700",
      "text-white",
      "text-primary-100",
    ],
    reason: "緑のグラデーションの帯とその上の文字（帯はダークでも反転しない）",
  },
  {
    file: `${U}/_lib/button-classes.ts`,
    classes: [
      "--color-primary-300",
      "--color-primary-50",
      "--color-primary-800",
      "--color-primary-100",
    ],
    reason:
      "帯色のボタンの CSS 変数のフォールバック（帯色は帯の定義側で dark: 済み）",
  },
  // Pro・VIP のバッジ（紫と金の地と、その上の金の文字。地が反転しない）
  {
    file: "_components/plan-badges.tsx",
    classes: [
      "from-violet-900",
      "via-purple-700",
      "to-violet-900",
      "text-amber-100",
      "ring-amber-300/70",
      "text-amber-300",
    ],
    reason: "VIP の紫の地と金の文字・輪",
  },
  // 規則どおりの反転の組・反転しても意味が同じ淡い色
  {
    file: `${U}/markdown-renderer.tsx`,
    classes: ["bg-surface-900", "text-surface-50"],
    reason: "コードブロックの濃い地と明るい文字の組（反転後も読める）",
  },
  {
    file: `${U}/language-switcher.tsx`,
    classes: ["text-surface-300"],
    reason: "淡い区切り（反転しても淡い区切りのまま）",
  },
  {
    file: `${P}/reference/glossary/_components/kana-row-nav.tsx`,
    classes: ["text-surface-300"],
    reason: "選べない行の淡い文字（反転しても淡いまま）",
  },
  {
    file: `${P}/dojo/_components/rank-stage-progress.tsx`,
    classes: ["hover:bg-surface-900/5"],
    reason: "hover の薄い膜（反転しても膜として成り立つ）",
  },
  // トグルのつまみ
  {
    file: `${U}/setting-toggle-row.tsx`,
    classes: ["bg-white"],
    reason: "トグルのつまみ",
  },
  {
    file: `${P}/practice/agari-score/_components/setting-toggle.tsx`,
    classes: ["bg-white"],
    reason: "トグルのつまみ",
  },
  // 卓・帯の塗りの上の文字と点棒
  {
    file: `${P}/_components/tehai-hand.tsx`,
    classes: ["text-white/70"],
    reason: "卓の上の文字",
  },
  {
    file: `${PRACTICE}/practice-card-visual.tsx`,
    classes: ["text-white", "text-white/80", "bg-amber-50", "text-amber-700"],
    reason:
      "卓の上の文字と淡い琥珀のピル（ピルに dark: を足すと紺の卓に溶けるのでライトの組のまま）",
  },
  {
    file: `${PRACTICE}/fu-han-example-label.tsx`,
    classes: ["text-white"],
    reason: "卓の上の文字",
  },
  {
    file: `${PRACTICE}/riichi-stick.tsx`,
    classes: ["text-white/70"],
    reason: "卓の上の点棒のラベル",
  },
  {
    file: `${PRACTICE}/related-practice-links.tsx`,
    classes: ["text-white/70"],
    reason: "卓の上の文字",
  },
  {
    file: `${PRACTICE}/practical-practice-banners.tsx`,
    classes: ["text-white"],
    reason: "卓の上の文字",
  },
  {
    file: `${PRACTICE}/tehai-display.tsx`,
    classes: ["text-white", "text-white/70", "text-yellow-300"],
    reason: "卓の上の文字と「親」の黄色",
  },
  // 塗り・枠・印の色そのもの（帯・カテゴリ・状態の記号）
  {
    file: `${PRACTICE}/challenge-status-bar.tsx`,
    classes: ["text-red-500", "text-surface-200"],
    reason: "残りのハートの赤と、失ったハートの地に溶ける淡い印",
  },
  {
    file: `${P}/practice/tenpai-score/_components/wait-cell-grid.tsx`,
    classes: ["border-amber-300"],
    reason: "待ちの区切りの破線",
  },
  {
    file: `${P}/lessons/_components/curriculum-toc-view.tsx`,
    classes: [
      "bg-rose-500",
      "bg-primary-500",
      "bg-amber-500",
      "bg-sky-500",
      "bg-violet-500",
    ],
    reason: "教材カテゴリの塗り",
  },
  {
    file: `${P}/lessons/patterns/_components/tehai-pattern-guide-list.tsx`,
    classes: ["bg-teal-500"],
    reason: "教材カテゴリの塗り（手牌パターンの解説の一覧）",
  },
  {
    file: `${P}/lessons/_components/chapter-row.tsx`,
    classes: ["bg-amber-500"],
    reason: "現在地の縦線の塗り",
  },
  {
    file: `${P}/lessons/_components/lesson-question-card.tsx`,
    classes: ["text-amber-600"],
    reason: "注意の印（カードの地に対して 4.5:1 以上）",
  },
  {
    file: `${P}/lessons/tehai-fu/_components/tehai-fu-example.tsx`,
    classes: ["text-amber-600"],
    reason: "注意の印（カードの地に対して 4.5:1 以上）",
  },
];

/**
 * コメントを空白に置き換える（行番号は保つ）
 *
 * 行頭が `//` の行と `/* … *\/`（JSX の `{/* … *\/}` も）を消す。行の途中の `//` は
 * URL の文字列と区別できないので消さない。
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/^\s*\/\/.*$/gm, "");
}

interface Hit {
  file: string;
  line: number;
  token: string;
}

function collectHits(): Hit[] {
  const hits: Hit[] = [];
  for (const dir of SCAN_DIRS) {
    for (const path of listSourceFiles(resolve(APP_DIR, dir))) {
      const file = relative(APP_DIR, path);
      const lines = stripComments(readFileSync(path, "utf8")).split("\n");
      lines.forEach((text, index) => {
        if (text.includes("dark:")) return;
        for (const token of text.split(TOKEN_SEPARATOR)) {
          if (!RULE_PATTERN.test(token)) continue;
          if (SELECTED_FILL.test(token) && SELECTED_RING.test(text)) continue;
          hits.push({ file, line: index + 1, token });
        }
      });
    }
  }
  return hits;
}

function isAllowed(hit: Hit): boolean {
  return ALLOWED.some(
    (entry) => entry.file === hit.file && entry.classes.includes(hit.token),
  );
}

describe("ユーザー向け画面の色の使い方", () => {
  const hits = collectHits();

  it("規則の色は dark: を添えるか役割のトークンに置き換え、残すものは許可リストに理由を書く", () => {
    const violations = hits
      .filter((hit) => !isAllowed(hit))
      .map((hit) => `${hit.file}:${hit.line} ${hit.token}`);
    expect(violations).toEqual([]);
  });

  it("許可リストに使われていない項目を残さない（直した後に古い許可で取りこぼしを隠さない）", () => {
    const stale = ALLOWED.flatMap((entry) =>
      entry.classes
        .filter(
          (token) =>
            !hits.some((hit) => hit.file === entry.file && hit.token === token),
        )
        .map((token) => `${entry.file} ${token}`),
    );
    expect(stale).toEqual([]);
  });

  it("選択中の塗りが輪を伴わなければ違反として拾う", () => {
    const line = 'className="bg-selected text-selected-foreground"';
    const tokens = line
      .split(TOKEN_SEPARATOR)
      .filter(
        (token) =>
          RULE_PATTERN.test(token) &&
          !(SELECTED_FILL.test(token) && SELECTED_RING.test(line)),
      );
    expect(tokens).toEqual(["bg-selected"]);
  });

  it("直した後の selected の派生トークンは規則に当たらない", () => {
    for (const token of [
      "text-selected-foreground",
      "border-selected-ring",
      "ring-selected-ring",
      "bg-selected-subtle",
    ]) {
      expect(RULE_PATTERN.test(token)).toBe(false);
    }
  });
});
