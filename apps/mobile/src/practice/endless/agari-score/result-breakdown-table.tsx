import { useTranslations } from "use-intl";
import { resolveYakuCheatsheetName } from "@mahjong-scoring/features/yaku/examples";

import { DetailTable } from "../../components/detail-table";

/** 内訳の 1 行（役名と翻数 / 符の理由と符） */
export interface DetailItem {
  readonly name: string;
  /**
   * 行に出す文言（今の言語の辞書で引いたもの）。省略時は `name` をそのまま出す
   *
   * 役名・符の理由は core が日本語で持つので、英語の端末に漢字を残さないよう
   * 置く側が辞書で引いて渡す。役一覧の着地先は訳ではなく `name` で解決する。
   */
  readonly label?: string;
  readonly value: number;
}

/**
 * 答え合わせの内訳の表（web の `ResultBreakdownTable`）
 * 符詳細・役詳細の表
 *
 * 翻数・符の内訳の行を {@link DetailTable} で並べる。答え合わせの一覧で押した
 * 行（翻数・符）のすぐ下に開くので、出すのは行の値に要る最小限だけにする:
 *
 * - 合計は、行の正解の値と同じになるので出さない
 * - 符の切り上げがあるときだけ、合計と「切り上げ後 40符」を据える。合計が
 *   そのまま答えにならない理由がそこにある（理由は {@link DetailTable} の
 *   `conclusion`）
 * - 点数表への導線は持たない（点数の行が開く）
 *
 * 翻数の内訳の役の行は、ほかの練習の翻数の内訳（`YakuBreakdown`）と同じく
 * 押すと役一覧がその役で開く。一覧の「役」の行は役も答える設定のときにしか
 * 出ないため、既定の設定ではここが役一覧を役の位置で開く導線になる。
 */
export function ResultBreakdownTable({
  items,
  total,
  suffix,
  roundedTotal,
  onOpenYakuList,
}: {
  readonly items: readonly DetailItem[];
  /** 内訳の合計（切り上げの前） */
  readonly total: number;
  /** 値の単位（「翻」「符」） */
  readonly suffix: string;
  /** 切り上げた後の値（符の正解）。合計と同じなら合計も切り上げも出さない */
  readonly roundedTotal?: number;
  /**
   * 役の行を押したときの処理（翻数の内訳だけで渡す）。渡すと早見表に載る役の
   * 行が押せる行になる。状況役・ドラは一覧に無いため文字のまま
   */
  readonly onOpenYakuList?: (yakuName: string) => void;
}) {
  const t = useTranslations("agariScore");
  const tChallenge = useTranslations("challenge");
  const withSuffix = (value: number) => `${value}${suffix}`;
  const roundsUp = roundedTotal !== undefined && roundedTotal !== total;
  return (
    <DetailTable
      rows={items.map((detail) => ({
        label: detail.label ?? detail.name,
        value: withSuffix(detail.value),
        link:
          onOpenYakuList !== undefined &&
          resolveYakuCheatsheetName(detail.name) !== undefined
            ? {
                onPress: () => onOpenYakuList(detail.name),
                accessibilityHint: tChallenge("openInYakuList"),
              }
            : undefined,
      }))}
      total={
        roundsUp
          ? { label: t("result.details.total"), value: withSuffix(total) }
          : undefined
      }
      conclusion={
        roundsUp
          ? {
              label: t("result.details.roundedUp"),
              value: withSuffix(roundedTotal),
            }
          : undefined
      }
      // 開いた行の値（右端に矢印）と内訳の値の右端をそろえる
      alignWithChevron
    />
  );
}
