import { TABLE_FORMATS, type TableFormat } from "@mahjong-scoring/core";
import { getTranslations } from "next-intl/server";
import { isDailyProblemDisabled } from "@/lib/daily-problem/today";
import { readDailyProblemStatus } from "../_lib/daily-problem-status";
import { DailyProblemControl } from "./daily-problem-control";

/** 1 つの形式の本日の問題の在庫と、日単位の公開状態。 */
async function DailyProblemFormatStatus({
  tableFormat,
}: {
  readonly tableFormat: TableFormat;
}) {
  const [t, tCommon, status] = await Promise.all([
    getTranslations("admin.dailyProblem"),
    getTranslations("common"),
    readDailyProblemStatus(new Date(), tableFormat),
  ]);
  return (
    <div className="space-y-4 border-t border-surface-200 pt-4">
      {/* 例: common.tableFormat.sanma */}
      <h4 className="font-semibold text-surface-900">
        {tCommon(`tableFormat.${tableFormat}`)}
      </h4>
      <p className="text-sm">
        {t("inventory", {
          total: status.total,
          checked: status.checked,
          eligible: status.eligible,
        })}
      </p>
      {status.recent.length === 0 && <p className="text-sm">{t("empty")}</p>}
      {status.recent.map((row) => (
        <DailyProblemControl
          key={row.day}
          day={row.day}
          tableFormat={tableFormat}
          withheldReason={row.withheldReason}
        />
      ))}
    </div>
  );
}

/** 本日の問題の在庫と日単位の公開状態（四麻と三麻）。問題の差し替えは行わない。 */
export async function DailyProblemStatus() {
  const t = await getTranslations("admin.dailyProblem");
  return (
    <section className="admin-panel space-y-4 p-6">
      <h3 className="text-lg font-semibold text-surface-900">{t("title")}</h3>
      <p className="text-sm">
        {isDailyProblemDisabled() ? t("disabled") : t("enabled")}
      </p>
      <p className="text-sm text-surface-600">{t("note")}</p>
      {TABLE_FORMATS.map((tableFormat) => (
        <DailyProblemFormatStatus key={tableFormat} tableFormat={tableFormat} />
      ))}
    </section>
  );
}
