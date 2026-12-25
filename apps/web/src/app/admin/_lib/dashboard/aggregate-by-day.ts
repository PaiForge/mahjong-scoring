export interface DailyCount {
  /** YYYY-MM-DD（JST） */
  readonly date: string;
  readonly count: number;
}

/**
 * 日付範囲を 0 件の日も含めて埋める。
 */
export function fillDateRange(
  startDate: string,
  endDate: string,
  countsByDate: Map<string, number>,
): DailyCount[] {
  const result: DailyCount[] = [];
  const current = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  while (current <= end) {
    const dateKey = current.toISOString().slice(0, 10);
    result.push({ date: dateKey, count: countsByDate.get(dateKey) ?? 0 });
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return result;
}
