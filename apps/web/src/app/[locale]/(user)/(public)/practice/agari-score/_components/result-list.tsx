"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ResultAnswerCell } from "@mahjong-scoring/features/results/score-result-rows";
import { ChevronDownIcon } from "@/app/[locale]/(user)/_components/icons/chevron-down-icon";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { JudgementMark } from "../../_components/judgement-mark";

/** 行が自前の枠を持たない面（聴牌形のタブパネル）の中にあるか */
const EmbeddedContext = createContext(false);

/**
 * スマホ幅の答え合わせの一覧の外枠（アプリの `ResultTableFrame` と同じ形）
 * 結果一覧の枠
 *
 * デスクトップ幅の 3 列の表（`ResultTableFrame`）の代わりに、項目（役・翻数・
 * 符・点数）を 1 行ずつ並べる。列見出しと正解の列の帯は、狭い画面で 3 列に
 * 割ると値が詰まるので持たず、各行が「正解」「あなたの回答」の小さな見出しを
 * 値の前に添える（{@link ResultListRow}）。翻数・符の内訳と点数表の抜粋は、
 * 押した行のすぐ下に開く。
 *
 * 点数計算の結果と役なしのマス（聴牌形の点数計算）で同じ枠を使い、タブを
 * 切り替えても一覧の形が変わらないようにする。行の間の線はこの枠が引く。
 */
export function ResultList({
  children,
  embedded = false,
}: {
  /** 項目ごとの {@link ResultListRow} */
  readonly children: ReactNode;
  /**
   * 既に白い枠を持つ面の中に置くか（聴牌形の点数計算のタブパネル）。
   * 真なら一覧自身の枠と行の左右の余白を外す（白い枠の入れ子にしない）
   */
  readonly embedded?: boolean;
}) {
  return (
    <EmbeddedContext value={embedded}>
      <div
        className={`divide-y divide-surface-200 bg-white ${
          embedded
            ? ""
            : // 開いた中身の淡い地が角からはみ出さないよう切り落とす
              "overflow-hidden rounded-panel border border-panel"
        }`}
      >
        {children}
      </div>
    </EmbeddedContext>
  );
}

/** 行を押したときの処理と、右端の矢印の向き */
interface ResultListRowAction {
  readonly onPress: () => void;
  /**
   * `open` はモーダル（役一覧）を開く行で右向きの矢印、`expand` は行のすぐ下の
   * 中身を開閉する行で下向きの矢印（開いている間は上向き）
   */
  readonly kind: "open" | "expand";
  /** `expand` の行の中身が開いているか */
  readonly expanded?: boolean;
  /** 押すと何が起きるか（ツールチップ） */
  readonly hint: string;
}

/**
 * 一覧の 1 行（項目名 / 正解 / あなたの回答。アプリの `ResultRow` と同じ形）
 * 結果一覧の行
 *
 * 左に項目名、右に正解の値とその下にあなたの回答を右端でそろえて重ねる。
 * 2 つの値の右端が縦にそろうので、横に並べた列と同じく桁を見比べられる。
 * 正解を上に置くのは、答え合わせで覚えて帰るのが正解のほうだから。
 *
 * `action` を渡すと行全体が押せる面になり、右端に矢印を出す。`expand` の行は
 * 開いている間だけ `expandedContent` を行のすぐ下に出す。内訳は一段字下げした
 * 淡い地に載せ、行に付く注釈であることを示す。表（点数表の抜粋）は字下げ
 * すると左だけ余白が広い箱になるので、`expandedLayout="flush"` で幅いっぱいに置く。
 *
 * 行を押せる面にするのは、行に重ねた透明なボタン。行そのものを `<button>` に
 * すると、値の中の押せるもの（役のチップ = 役一覧をその役で開くボタン）が
 * ボタンの入れ子になる。値は重ねたボタンの上に描いて当たり判定を外し
 * （`pointer-events-none`）、値の中のボタンだけ当たり判定を戻す。
 */
export function ResultListRow({
  label,
  answer,
  correct,
  final = false,
  action,
  expandedContent,
  expandedLayout = "indented",
  tourId,
}: {
  readonly label: string;
  readonly answer: ReactNode;
  readonly correct: ReactNode;
  /**
   * 最後の行（点数）。翻・符から出る最終的な答えなので、項目名を濃くして
   * 途中の値と分ける（値の大きさは {@link ResultListCorrectValue} の `emphasis`）
   */
  readonly final?: boolean;
  readonly action?: ResultListRowAction;
  /** `expand` の行が開いている間、行のすぐ下に出すもの */
  readonly expandedContent?: ReactNode;
  /**
   * 開いた中身の置き方。`indented`（既定）は項目名より一段字下げする（内訳の
   * 行）。`flush` は余白を持たず、幅いっぱいに置く（表）
   */
  readonly expandedLayout?: "indented" | "flush";
  /** ヘルプツアーが照らすときの `data-tour-id`（行全体を照らす） */
  readonly tourId?: string;
}) {
  const t = useTranslations("agariScore");
  const embedded = useContext(EmbeddedContext);
  const labelId = useId();
  const panelId = useId();
  const expands = action?.kind === "expand";
  const expanded =
    expands && action.expanded === true && expandedContent !== undefined;
  const Chevron = action?.kind === "open" ? ChevronRightIcon : ChevronDownIcon;

  return (
    <div data-tour-id={tourId}>
      <div
        className={`relative flex min-h-11 items-center gap-3 py-3 ${
          embedded ? "" : "px-4"
        }`}
      >
        {action !== undefined && (
          <button
            type="button"
            onClick={action.onPress}
            title={action.hint}
            aria-labelledby={labelId}
            aria-expanded={expands ? (action.expanded ?? false) : undefined}
            aria-controls={expanded ? panelId : undefined}
            className={`absolute inset-y-0 cursor-pointer rounded-md transition-colors active:bg-surface-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              // 枠の無い面の中では、押したときの地を本文の左右へ少し広げる
              embedded ? "-inset-x-2" : "inset-x-0"
            }`}
          />
        )}
        <span
          id={labelId}
          className={`pointer-events-none relative text-sm whitespace-nowrap ${
            final ? "font-bold text-surface-900" : "text-surface-700"
          }`}
        >
          {label}
        </span>
        <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col items-end gap-1 [&_button]:pointer-events-auto">
          <ValueLine caption={t("result.headers.correct")}>{correct}</ValueLine>
          <ValueLine caption={t("result.headers.answer")}>{answer}</ValueLine>
        </div>
        {action !== undefined && (
          <Chevron
            className={`pointer-events-none relative size-4 shrink-0 text-surface-400 transition-transform ${
              action.expanded === true ? "rotate-180" : ""
            }`}
          />
        )}
      </div>
      {expanded && (
        <div id={panelId} className={expandedClasses(embedded, expandedLayout)}>
          {expandedContent}
        </div>
      )}
    </div>
  );
}

/** 開いた中身の地と余白 */
function expandedClasses(
  embedded: boolean,
  layout: "indented" | "flush",
): string {
  if (layout === "flush") return embedded ? "mb-2" : "";
  // 項目名より一段字下げし、内訳の値の右端は行の値（矢印の左）とそろえる
  return embedded
    ? "mb-2 rounded-md bg-surface-50 pb-1 pl-4 pr-7"
    : "bg-surface-50 pb-1 pl-8 pr-11";
}

/** 値の 1 段（小さな見出しと値）。右端でそろえる */
function ValueLine({
  caption,
  children,
}: {
  readonly caption: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex max-w-full items-center justify-end gap-2">
      <span className="shrink-0 text-xs text-surface-500">{caption}</span>
      <div className="min-w-0 text-right">{children}</div>
    </div>
  );
}

/**
 * 「あなたの回答」の値（features の {@link ResultAnswerCell} を描く）
 * 回答の値
 *
 * 判定付きの値と未回答の印の描き分けをここ 1 か所に置く（表の形の
 * `ResultAnswerTableCell` と対）。正誤の印は値の前に置く — 後ろに置くと
 * 正解の値と右端がそろわない。
 */
export function ResultListAnswerValue({
  cell,
}: {
  readonly cell: ResultAnswerCell;
}) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  if (cell.kind !== "judged") {
    return (
      <span className="text-sm text-surface-400">{t("result.unanswered")}</span>
    );
  }
  return (
    <span
      className={`text-sm ${cell.isCorrect ? "text-success" : "text-destructive"}`}
    >
      <JudgementMark
        verdict={cell.isCorrect ? "correct" : "incorrect"}
        label={tCommon(cell.isCorrect ? "correct" : "incorrect")}
      />{" "}
      {cell.value}
    </span>
  );
}

/**
 * 正解の値（太字）
 *
 * 押して何かを開くのは行（{@link ResultListRow} の `action`）で、値そのものは
 * 文字のまま。
 */
export function ResultListCorrectValue({
  value,
  emphasis = false,
}: {
  readonly value: string;
  /**
   * 最終的な答え（点数）として一段大きくする。それ以上大きくしないのは、
   * ツモの支払い（「1300・2600点」等）が行に収まらなくなるため
   */
  readonly emphasis?: boolean;
}) {
  return (
    <span
      className={`font-bold text-surface-900 ${emphasis ? "text-base" : "text-sm"}`}
    >
      {value}
    </span>
  );
}
