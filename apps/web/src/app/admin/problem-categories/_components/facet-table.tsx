import { useTranslations } from "next-intl";

import { TableHead } from "@/app/admin/_components/table-head";
import { adminChipClasses } from "@/app/admin/_lib/chip-classes";
import { SCORE_YAKU_NAME_MAP, type MachiType } from "@mahjong-scoring/core";

import { TileList } from "../../problem-reports/_components/tile-list";

/** 和了の表の列（左から）。見出しの辞書キー `admin.problemCategories.problem.columns.<key>` と同じ */
const COLUMNS = [
  "agariHai",
  "winType",
  "score",
  "yaku",
  "machi",
  "rules",
] as const;

/** ルールで変わる印（辞書キー `admin.problemCategories.flags.<印>`）と、属性の行の項目の対応 */
const FLAG_VALUES = {
  renfonpai: "variesByRenfonpai",
  kiriage: "variesByKiriage",
  yakumanRules: "variesByYakumanRules",
} as const;

const FLAGS = ["renfonpai", "kiriage", "yakumanRules"] as const;

/**
 * 和了の表の 1 行（和了 1 つの属性）
 * 和了属性の行
 *
 * DB の属性の行（`practice_problem_facets`。役なしの行は値が NULL）と、その場で計算した
 * 属性の行（features の `ProblemFacetRow`。役なしの行は項目ごと無い）の両方を受ける。
 */
export interface FacetTableRow {
  readonly agariHai: number;
  readonly isTsumo: boolean;
  /** `scored` 以外は、役が無くロンできない和了 */
  readonly result: string;
  readonly han?: number | null;
  readonly fu?: number | null;
  readonly points?: number | null;
  readonly yaku?: readonly string[] | null;
  readonly doraHan?: number | null;
  readonly uraDoraHan?: number | null;
  readonly machi?: MachiType | null;
  readonly variesByRenfonpai?: boolean | null;
  readonly variesByKiriage?: boolean | null;
  readonly variesByYakumanRules?: boolean | null;
}

/**
 * 和了ごとの正解と属性の表（管理画面用）
 * 和了属性の表
 *
 * 和了形は 1 行、聴牌形は待ち × ツモ/ロンの行。値は標準ルールでの正解で、連風牌 4 符・
 * 切り上げ満貫・役満ルールを切り替えると変わる和了には「ルールで変わる」の印を出す。
 * 役が無くロンできない和了は「役なし」とだけ出す。役の名前は core の内訳の表示名
 * （`SCORE_YAKU_NAME_MAP`。場風・自風は「場風牌 / 自風牌」）。
 *
 * サーバーコンポーネントからも、問題の作成フォームのプレビュー（クライアント）からも
 * 使うので、辞書は `useTranslations` で引き、サーバーだけのモジュールを import しない。
 */
export function FacetTable({
  rows,
}: {
  readonly rows: readonly FacetTableRow[];
}) {
  const t = useTranslations("admin.problemCategories");
  return (
    <div className="admin-table">
      <table className="w-full text-left text-sm">
        {/* 例: admin.problemCategories.problem.columns.winType */}
        <TableHead labels={COLUMNS.map((key) => t(`problem.columns.${key}`))} />
        <tbody>
          {rows.map((row) => {
            const flags = FLAGS.filter(
              (flag) => row[FLAG_VALUES[flag]] === true,
            );
            return (
              <tr
                key={`${String(row.agariHai)}:${String(row.isTsumo)}`}
                className="border-t border-surface-200"
              >
                <td className="px-4 py-2">
                  <TileList hais={[row.agariHai]} />
                </td>
                <td className="px-4 py-2 whitespace-nowrap">
                  {row.isTsumo ? t("problem.tsumo") : t("problem.ron")}
                </td>
                {row.result === "scored" ? (
                  <>
                    <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                      {t("problem.score", {
                        han: row.han ?? 0,
                        fu: row.fu ?? 0,
                        points: row.points ?? 0,
                      })}
                    </td>
                    <td className="px-4 py-2">
                      {(row.yaku ?? [])
                        .map((id) => SCORE_YAKU_NAME_MAP[id] ?? id)
                        .join("・")}
                      {(row.doraHan ?? 0) + (row.uraDoraHan ?? 0) > 0 &&
                        ` ${t("problem.dora", {
                          dora: row.doraHan ?? 0,
                          uraDora: row.uraDoraHan ?? 0,
                        })}`}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {/* 例: admin.problemCategories.machi.Ryanmen */}
                      {row.machi ? t(`machi.${row.machi}`) : "—"}
                    </td>
                    <td className="px-4 py-2">
                      <span className="flex flex-wrap gap-1">
                        {flags.map((flag) => (
                          <span
                            key={flag}
                            className={adminChipClasses("warning")}
                          >
                            {/* 例: admin.problemCategories.flags.kiriage */}
                            {t(`flags.${flag}`)}
                          </span>
                        ))}
                      </span>
                    </td>
                  </>
                ) : (
                  <td colSpan={4} className="px-4 py-2 text-surface-500">
                    {t("problem.noYaku")}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
