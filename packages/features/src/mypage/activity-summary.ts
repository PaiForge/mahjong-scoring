import { jstDayStartIso } from "../jst";
import { getPeriodRange } from "../my-record/period";
import { DATE_PERIOD_VALUES, type DatePeriod } from "../my-record/types";
import type { PracticeMenuType } from "../practice-menu-types";

import { buildExpBreakdown, type ExpBreakdown } from "./exp-breakdown";

/**
 * アクティビティの 1 日分（web のヒートマップとアプリ向け API の共通の形）
 * アクティビティ日
 */
export interface ActivityDayEntry {
  /** JST の暦日（`YYYY-MM-DD`） */
  readonly date: string;
  /** その日に得た経験値の合計 */
  readonly exp: number;
  /** 練習種別（menuType）ごとの経験値。活動の無い日は空 */
  readonly expByMenuType: Readonly<Record<string, number>>;
}

/**
 * アクティビティの見出しの数字と内訳
 * アクティビティ要約
 */
export interface ActivitySummary {
  /** 見出しに出す経験値の合計（選んだ日、無ければ並べた日すべて） */
  readonly total: number;
  /** 同じ日々の練習ごとの内訳 */
  readonly breakdown: ExpBreakdown;
}

/**
 * 並べた日々（選んだ日があればその日だけ）の合計と練習ごとの内訳をまとめる
 * アクティビティ要約組み立て
 *
 * マイページのアクティビティは、見出しに常に数字を置き、内訳を常に出す
 * （blindfold-chess のマイページと同じ）。棒を選んでいなければ並べた日々
 * （直近 7 日）の合計と内訳、選んでいればその日のもの。選ばないと何も
 * 出ない欄にしない — 開いた直後に読める数字が無く、押してみるまで中身が
 * あるかも分からない。
 *
 * @param days - 並べた日々
 * @param selectedDate - 選んだ日（無ければ undefined）。`days` の中の日に限る
 *   （web の PC 幅の格子で直近 7 日より前の日を選んだときは、呼び出し側が
 *   その日を `days` に入れて渡す）
 */
export function summarizeActivity(
  days: readonly ActivityDayEntry[],
  selectedDate: string | undefined,
): ActivitySummary {
  const shown =
    selectedDate === undefined
      ? days
      : days.filter((day) => day.date === selectedDate);
  const merged: Record<string, number> = {};
  for (const day of shown) {
    for (const [menuType, exp] of Object.entries(day.expByMenuType)) {
      merged[menuType] = (merged[menuType] ?? 0) + exp;
    }
  }
  return {
    total: shown.reduce((sum, day) => sum + day.exp, 0),
    breakdown: buildExpBreakdown(merged),
  };
}

/**
 * ある練習の経験値を得た日を含む、マイレコードの期間を選ぶ
 * 内訳行の期間選択
 *
 * 内訳の行はその練習のマイレコードを開く。マイレコードは既定で「今週」を
 * 開くが、直近 7 日は先週にまたがるので、先週の分だけの練習を開くと空の
 * 週が出る。並べた日々のうち、その練習の経験値がある最も新しい日を含む
 * いちばん短い期間（今週 → 先週 → 今月 → 先月の順）を返す。どれにも
 * 入らない古い日（web の PC 幅の格子）は undefined（既定の期間で開く）。
 *
 * @param days - 内訳に数えた日々（{@link summarizeActivity} と同じ選び方）
 * @param menuType - 行の練習種別
 * @param now - 「今」。期間の境界を JST で切る基準
 */
export function activityRecordsPeriod(
  days: readonly ActivityDayEntry[],
  menuType: PracticeMenuType,
  now: Date,
): DatePeriod | undefined {
  const newest = days
    .filter((day) => (day.expByMenuType[menuType] ?? 0) > 0)
    .map((day) => day.date)
    .reduce<string | undefined>(
      (latest, date) => (latest === undefined || date > latest ? date : latest),
      undefined,
    );
  if (newest === undefined) return undefined;
  const instant = new Date(jstDayStartIso(newest)).getTime();
  return DATE_PERIOD_VALUES.find((period) => {
    const { start, end } = getPeriodRange(period, now);
    return instant >= start.getTime() && instant < end.getTime();
  });
}
