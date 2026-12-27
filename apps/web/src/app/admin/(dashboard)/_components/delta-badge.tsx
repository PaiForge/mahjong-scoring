import { adminChipClasses } from "@/app/admin/_lib/chip-classes";
import {
  formatPercentChange,
  percentChange,
} from "@/app/admin/_lib/dashboard/kpi-math";

/**
 * 直前の期間からの増減率のチップ
 * 増減チップ
 *
 * 良くなれば緑、悪くなれば赤、変わらなければ灰。直前の期間が 0 なら率が無いので
 * 「—」にし、理由を読み上げとホバーで伝える。
 */
export function DeltaBadge({
  current,
  previous,
  noComparisonLabel,
  lowerIsBetter = false,
}: {
  readonly current: number;
  readonly previous: number;
  readonly noComparisonLabel: string;
  /** 増えると困る数（登録の途中で止まった人など） */
  readonly lowerIsBetter?: boolean;
}) {
  const change = percentChange(current, previous);
  if (change === undefined) {
    return (
      <span title={noComparisonLabel} className={adminChipClasses("neutral")}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{noComparisonLabel}</span>
      </span>
    );
  }

  const label = formatPercentChange(change);
  // 丸めて 0.0% になる差には色を付けない
  const increased = label.startsWith("+");
  const decreased = label.startsWith("−");
  const tone =
    !increased && !decreased
      ? "neutral"
      : increased === lowerIsBetter
        ? "danger"
        : "success";
  return (
    <span className={`tabular-nums ${adminChipClasses(tone)}`}>{label}</span>
  );
}
