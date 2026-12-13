import { useId, type ReactNode } from "react";
import { ChevronDownIcon } from "@/app/[locale]/(user)/_components/icons/chevron-down-icon";

import type { JudgementVerdict } from "@mahjong-scoring/features/results/result-schemas";

/**
 * 押すと行のすぐ下に中身を開閉する行の処理（点数系の結果の答え合わせの正解の行で
 * 点数表の抜粋を開く）
 */
export interface DetailTableRowExpansion {
  /** 中身が開いているか */
  readonly expanded: boolean;
  readonly onToggle: () => void;
  /** 押すと何が起きるか（ツールチップ） */
  readonly hint: string;
  /** 開いている間、行のすぐ下に表の幅いっぱいで出すもの（点数表の抜粋） */
  readonly content: ReactNode;
}

/** 名前と値の1行 */
interface DetailTableRow {
  /** 行の見出し（役名・符の理由・「正解」など）。役一覧を開くボタンにもなる */
  readonly label: ReactNode;
  /** 表示する値。単位まで含めた文字列か、牌・チップ・リンクを含む要素 */
  readonly value: ReactNode;
  /** 値の色。正誤を示す行だけが指定する（既定は本文色） */
  readonly tone?: JudgementVerdict;
  /**
   * 渡すと行全体が押せるボタンになり、右端に下向きの矢印（開いている間は
   * 上向き）を出して、押すと行のすぐ下に中身を開閉する（スマホ幅の答え合わせの
   * 一覧 `ResultListRow` の点数の行と同じ形）
   */
  readonly expansion?: DetailTableRowExpansion;
}

const TONE_CLASSES: Readonly<Record<JudgementVerdict, string>> = {
  correct: "text-success",
  incorrect: "text-destructive",
};

interface DetailTableProps {
  /**
   * カードの見出し（「答え合わせ」「翻数の内訳」など）。
   * 詳細がこの表 1 枚だけで、何の表かが見出しなしでも明らかなときは省く
   */
  readonly title?: string;
  readonly rows: readonly DetailTableRow[];
  /** 実線で締める最終行（内訳の合計）。持たない表もある */
  readonly total?: Omit<DetailTableRow, "tone">;
  /**
   * 合計の後に出す最終的な値（符の「切り上げ後 40符」）。表の結論なので、
   * 値を表の中でいちばん大きく濃くする
   */
  readonly conclusion?: Omit<DetailTableRow, "tone">;
  /** 合計の後に効く丸め（切り上げ・役満止まり）の補足 */
  readonly note?: ReactNode;
}

/**
 * 結果詳細の名前と値の表
 * 詳細表
 *
 * 答え合わせも符・翻の内訳も「名前と値が並ぶ」同じ形なので、体裁をここに
 * 集約して、1つの詳細の中で見た目が割れないようにする。
 *
 * 枠は持たない。置かれるのは結果詳細のアコーディオンや出題後の
 * フィードバックの中——既に枠を持つ面の内側——なので、ここで枠を立てると
 * 入れ子が増え、地から浮いた別の資料に見える。区切りは外側の面が持つ。
 *
 * 参照表の {@link DataTable} は使わない。あちらは 1 ページを占める表
 * （点数表・教本の早見表）のための体裁で、色付きの見出し帯を持つ。ここは
 * 列見出しも置かない（2列しかなく、名前と値は見れば分かる）。行区切りの
 * 淡い実線と、最後を締める一段濃い線だけで読ませる。
 *
 * 濃さは見出し（何の表か）> 合計 > 値 > 名前の順。中身が見出しより濃いと
 * 表の切れ目が読めず、いくつも積むと1枚の帳票のように見えてしまう。
 *
 * 値は右端で揃える（符・翻・点数は桁が揃う方が読みやすい）。役のチップの
 * ように自分で flex を張る値は、セルいっぱいに広がってそのまま左から並ぶ。
 *
 * 合計がそのまま答えにならないとき（符の切り上げ）は `conclusion` で答えを
 * 合計の下に据える。小さな補足（「32符 → 40符（切り上げ）」）では、内訳の
 * 合計 32符 と答えの 40符 のどちらが正解なのかが一目で読めず、切り上げを
 * 忘れた人ほど 32符 を答えだと読む。強調は結論の 1 か所だけにし、行ごとの
 * 色分けやカードは足さない（表の丈を増やさない）。
 *
 * 行の下に中身を開閉する行（`expansion`）があるときは、どの行の値も矢印の
 * ぶんだけ右を空け、値の右端を矢印の有無に依らずそろえる。
 */
export function DetailTable({
  title,
  rows,
  total,
  conclusion,
  note,
}: DetailTableProps) {
  const hasExpansion = rows.some((row) => row.expansion !== undefined);
  return (
    <div className="space-y-1.5">
      {title !== undefined && (
        <p className="text-sm font-bold text-surface-900">{title}</p>
      )}

      <table className="w-full text-sm">
        <tbody className="divide-y divide-surface-100">
          {rows.map((row, i) =>
            row.expansion === undefined ? (
              <tr key={i}>
                <td className="py-2 pr-4 text-left align-top whitespace-nowrap text-surface-500">
                  {row.label}
                </td>
                <td
                  className={`py-2 text-right align-top ${
                    row.tone ? TONE_CLASSES[row.tone] : "text-surface-600"
                  } ${hasExpansion ? CHEVRON_GUTTER_CLASSES : ""}`}
                >
                  {row.value}
                </td>
              </tr>
            ) : (
              <ExpandableRows key={i} row={row} expansion={row.expansion} />
            ),
          )}
          {total !== undefined && (
            // 合計の線は tr ではなくセルに置く。tbody の divide-* は
            // セレクタの詳細度が高く、tr 側に border 色を書いても区切りの色に負ける
            <tr>
              <td className="border-t border-surface-300 py-2 pr-4 text-left font-bold whitespace-nowrap text-surface-700">
                {total.label}
              </td>
              <td
                className={`border-t border-surface-300 py-2 text-right font-bold text-surface-700 ${
                  hasExpansion ? CHEVRON_GUTTER_CLASSES : ""
                }`}
              >
                {total.value}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {conclusion !== undefined && (
        <p className="flex items-baseline justify-end gap-2 text-xs text-surface-500">
          {conclusion.label}
          <span className="text-base font-bold text-surface-900">
            {conclusion.value}
          </span>
        </p>
      )}

      {note !== undefined && (
        <p className="text-right text-xs text-surface-500">{note}</p>
      )}
    </div>
  );
}

/** 矢印を持たない行の値の右に空ける幅（矢印の幅 + 値との間） */
const CHEVRON_GUTTER_CLASSES = "pr-6";

/**
 * 行の下に中身を開閉する行（押せる行と、開いている間の中身の行）
 *
 * 行全体を 1 つの `<button>` にする（値は文字だけで、中に押せるものを持たない）。
 * 押している間の地は行の左右へ少し広げ、文字の左端は押せない行とそろえる。
 */
function ExpandableRows({
  row,
  expansion,
}: {
  readonly row: DetailTableRow;
  readonly expansion: DetailTableRowExpansion;
}) {
  const panelId = useId();
  return (
    <>
      <tr>
        <td colSpan={2} className="p-0">
          <button
            type="button"
            onClick={expansion.onToggle}
            title={expansion.hint}
            aria-expanded={expansion.expanded}
            aria-controls={expansion.expanded ? panelId : undefined}
            className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-left transition-colors active:bg-surface-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="pr-2 whitespace-nowrap text-surface-500">
              {row.label}
            </span>
            <span
              className={`min-w-0 flex-1 text-right ${
                row.tone ? TONE_CLASSES[row.tone] : "text-surface-600"
              }`}
            >
              {row.value}
            </span>
            <ChevronDownIcon
              className={`mt-0.5 size-4 shrink-0 text-surface-400 transition-transform ${
                expansion.expanded ? "rotate-180" : ""
              }`}
            />
          </button>
        </td>
      </tr>
      {expansion.expanded && (
        <tr>
          <td id={panelId} colSpan={2} className="pb-2">
            {expansion.content}
          </td>
        </tr>
      )}
    </>
  );
}
