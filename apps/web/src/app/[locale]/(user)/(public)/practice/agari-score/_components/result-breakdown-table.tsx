"use client";

import { useTranslations } from "next-intl";
import { resolveYakuCheatsheetName } from "@mahjong-scoring/features/yaku/examples";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";

import { DetailTable } from "../../_components/detail-table";
import { ScoreTableValueButton } from "../../_components/score-table-value-button";

interface DetailItem {
  /** 役名（core の日本語）・符の理由。役一覧の着地先はこれで引く */
  readonly name: string;
  /**
   * 行に出す文言（今の言語の辞書で引いたもの）。省略時は `name` をそのまま出す
   *
   * 役名・符の理由は core が日本語で持つので、英語のページに漢字を残さないよう
   * 置く側が辞書で引いて渡す。役一覧の着地先は訳ではなく `name` で解決する。
   */
  readonly label?: string;
  readonly value: number;
}

interface ResultBreakdownTableProps {
  readonly items: readonly DetailItem[];
  /** 内訳の合計（切り上げの前） */
  readonly total: number;
  /** 値の単位（「翻」「符」） */
  readonly suffix: string;
  /** 切り上げた後の値（符の正解）。合計と同じなら切り上げの行を出さない */
  readonly roundedTotal?: number;
  /**
   * 答えの値（切り上げ後、切り上げが無ければ合計）を押したときの処理。
   * 渡すとその値が点数表を開くボタンになる。切り上げ前の合計は点数表の
   * 行に無いので押せるようにしない
   */
  readonly onOpenScoreTable?: () => void;
  /**
   * 役名を押したときの処理（翻数の内訳だけで渡す）。早見表の項目名に
   * 解決した役名（{@link resolveYakuCheatsheetName}）を受け取る。渡すと
   * 早見表に載る役の行の役名が押せる文字になる。状況役・ドラは一覧に
   * 無いため文字のまま
   */
  readonly onOpenYakuList?: (cheatsheetYakuName: string) => void;
  /**
   * 合計の行を出す条件（既定 `always`）。`whenRounded` は符の切り上げが
   * あるときだけ合計と「切り上げ後」を据える — 押した行のすぐ下に開く置き方
   * （スマホ幅）では、合計は行の正解の値と同じになるので出さない
   */
  readonly totals?: "always" | "whenRounded";
}

/**
 * 答え合わせの内訳の表
 * 符詳細・役詳細の表
 *
 * 翻数・符の内訳の行と合計を {@link DetailTable} で並べる。開閉と切り替えは
 * 置く側の `BreakdownPanel` が持つ。符の切り上げは合計の下に「切り上げ後 40符」
 * として据える（理由は {@link DetailTable} の `conclusion`）。
 *
 * 翻数の内訳の役名は、ほかの練習の翻数の内訳（`YakuBreakdownTable`）と
 * 同じく押すと役一覧がその役で開く。数え落とした役がどんな形だったかは、
 * 名前と翻数だけでは思い出せない。表の「役」の行の役チップからも開けるが、
 * その行は役も答える設定のときにしか出ない。
 */
export function ResultBreakdownTable({
  items,
  total,
  suffix,
  roundedTotal,
  onOpenScoreTable,
  onOpenYakuList,
  totals = "always",
}: ResultBreakdownTableProps) {
  const t = useTranslations("agariScore");
  const tChallenge = useTranslations("challenge");
  const withSuffix = (value: number) => `${value}${suffix}`;
  const answerValue = (value: number) =>
    onOpenScoreTable === undefined ? (
      withSuffix(value)
    ) : (
      <ScoreTableValueButton onClick={onOpenScoreTable}>
        {withSuffix(value)}
      </ScoreTableValueButton>
    );
  const isRounded = roundedTotal !== undefined && total !== roundedTotal;
  const itemLabel = (name: string, label: string) => {
    const cheatsheetName =
      onOpenYakuList === undefined
        ? undefined
        : resolveYakuCheatsheetName(name);
    if (onOpenYakuList === undefined || cheatsheetName === undefined) {
      return label;
    }
    return (
      <button
        type="button"
        onClick={() => onOpenYakuList(cheatsheetName)}
        title={tChallenge("openInYakuList")}
        className={TEXT_LINK_CLASSES}
      >
        {label}
      </button>
    );
  };

  return (
    <DetailTable
      rows={items.map((detail) => ({
        label: itemLabel(detail.name, detail.label ?? detail.name),
        value: withSuffix(detail.value),
      }))}
      total={
        totals === "always" || isRounded
          ? {
              label: t("result.details.total"),
              value: isRounded ? withSuffix(total) : answerValue(total),
            }
          : undefined
      }
      conclusion={
        isRounded
          ? {
              label: t("result.details.roundedUp"),
              value: answerValue(roundedTotal),
            }
          : undefined
      }
    />
  );
}
