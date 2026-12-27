import { DeltaBadge } from "./delta-badge";
import { formatAdminCount } from "@/app/admin/_lib/format-count";

/** 内訳 1 行 */
export interface CountBarRow {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  /** 直前の期間の数。渡すと増減のチップが付く */
  readonly previousCount?: number;
  /** 増えると困る数か（増減の色が逆になる） */
  readonly lowerIsBetter?: boolean;
}

/**
 * 内訳を「名前・棒・数（・増減）」の行で並べる
 * 内訳バー
 *
 * 棒の長さは合計に対する割合。渡された順のまま並べる（使った日数のように順序に
 * 意味がある内訳があるため、多い順に並べ替えない）。
 */
export function CountBarList({
  rows,
  noComparisonLabel,
}: {
  readonly rows: readonly CountBarRow[];
  readonly noComparisonLabel: string;
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-3 text-sm">
          <span className="w-32 shrink-0 text-surface-600">{row.label}</span>
          <span
            className="h-2 min-w-0 flex-1 rounded-sm bg-surface-100"
            aria-hidden="true"
          >
            <span
              className="block h-2 rounded-sm bg-primary-500"
              style={{
                width: `${total === 0 ? 0 : (row.count / total) * 100}%`,
              }}
            />
          </span>
          <span className="w-12 shrink-0 text-right font-medium tabular-nums">
            {formatAdminCount(row.count)}
          </span>
          {row.previousCount !== undefined && (
            <span className="w-18 shrink-0 text-right">
              <DeltaBadge
                current={row.count}
                previous={row.previousCount}
                noComparisonLabel={noComparisonLabel}
                lowerIsBetter={row.lowerIsBetter}
              />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
