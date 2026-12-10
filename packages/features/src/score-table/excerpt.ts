import { HIGH_SCORES } from "@mahjong-scoring/core";
import type { Fu } from "@mahjong-scoring/core";

import type { ScoreTableFocusTarget } from "./focus";
import { FU_ROWS } from "./score-grid";

/**
 * 点数表の抜粋（正解の行とその前後 1 行）
 * 点数表抜粋
 *
 * 答え合わせの点数の行の下に開く小さな表が出す行。符×翻表なら符の行、
 * 満貫以上の表なら区分の行を持つ。表の全体（切り替え付き）は別のシートで
 * 見せるので、ここでは「正解が表のどこにあり、隣と比べてどうか」が読める
 * だけの行に絞る。
 */
export type ScoreTableExcerpt =
  | { readonly viewMode: "normal"; readonly fuRows: readonly Fu[] }
  | {
      readonly viewMode: "high_score";
      readonly highScoreKeys: readonly string[];
    };

/**
 * 注目セルの前後 1 行ずつを切り出す
 * 点数表抜粋の切り出し
 *
 * 前後 1 行ずつの 3 行を基本に、表の端では内側へずらして 3 行を保つ
 * （20符なら 20・25・30符、役満なら倍満・三倍満・役満）。行の数を正解の
 * 位置で変えないのは、開くたびに表の高さが変わって見えないようにするため。
 * 注目先が無い（focus を解決できない）ときは `undefined`。
 */
export function scoreTableExcerpt(
  target: ScoreTableFocusTarget,
): ScoreTableExcerpt | undefined {
  if (target.viewMode === "normal") {
    const fu = target.normalCell?.fu;
    if (fu === undefined) return undefined;
    return { viewMode: "normal", fuRows: windowAround(FU_ROWS, fu) };
  }
  const key = target.highScoreKey;
  if (key === undefined) return undefined;
  const keys = HIGH_SCORES.map((item) => item.nameKey);
  return { viewMode: "high_score", highScoreKeys: windowAround(keys, key) };
}

/** `items` から `center` とその前後 1 つずつ（端では内側へずらして 3 つ） */
function windowAround<T>(items: readonly T[], center: T): readonly T[] {
  const index = items.indexOf(center);
  if (index === -1) return [center];
  const start = Math.min(Math.max(index - 1, 0), Math.max(items.length - 3, 0));
  return items.slice(start, start + 3);
}
