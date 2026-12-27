import { and, gte, lt, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import type { JstDateRange } from "./date-range";

/** 期間内として数える半開区間 `[from, toExclusive)` */
export type InstantRange = Pick<JstDateRange, "from" | "toExclusive">;

/**
 * 日時の列が半開区間 `[from, toExclusive)` に入るかの条件
 * 期間内条件
 *
 * 期間の端は列の演算子（gte / lt）で束ねる。列のエンコーダが Date を ISO 文字列の
 * バインド変数にする。素の sql テンプレートに Date を置くと、drizzle の postgres-js
 * ドライバが timestamptz の serializer を素通しに差し替えているため、Date のまま
 * ドライバへ渡って送信時に落ちる。
 *
 * @param column - 比べる timestamptz の列
 * @param range - 期間（`resolveJstDateRange` の結果をそのまま渡せる）
 */
export function withinRange(
  column: AnyPgColumn<{ data: Date }>,
  range: InstantRange,
): SQL | undefined {
  return and(gte(column, range.from), lt(column, range.toExclusive));
}
