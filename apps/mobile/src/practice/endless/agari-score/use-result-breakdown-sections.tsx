import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import type { FuDetail, ScoreQuestion } from "@mahjong-scoring/core";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import {
  buildScoreResultBreakdownSections,
  labelScoreResultBreakdownItems,
  type ScoreResultBreakdownTab,
} from "@mahjong-scoring/features/results/score-result-display";
import { ResultBreakdownTable } from "./result-breakdown-table";

/** 内訳 1 つ（翻数 / 符）と、その行の下に開く表 */
export interface ResultBreakdownSection {
  readonly kind: BreakdownKind;
  readonly content: ReactNode;
}

/**
 * 翻数・符の内訳を、答え合わせの一覧の行の下に開く表に組む
 * （web の `useResultBreakdownSections`）
 * 内訳の区画
 *
 * web は切り替えの見出し（「翻数 3翻」）付きの区画にして 1 つの展開エリアに
 * まとめるが、アプリは押した行のすぐ下にその内訳だけを開くので、見出しは
 * 持たない（行が見出しを兼ねる）。役の名前の行を押すと役一覧をその役で開く。
 * 内訳が無い種類（満貫以上の符など）は含まない。
 */
export function useResultBreakdownSections({
  tabs,
  answer,
  hanDisplay,
  onOpenYakuList,
  fuDetails,
  fuPractice,
}: {
  readonly tabs: readonly ScoreResultBreakdownTab[];
  readonly answer: Pick<ScoreQuestion["answer"], "han" | "fu">;
  readonly hanDisplay: (han: number) => string;
  readonly onOpenYakuList: (yakuName?: string) => void;
  /** 出題の符の内訳（符の行の文言を辞書で引き直すため） */
  readonly fuDetails?: readonly FuDetail[];
  /** 符の内訳の表の下に置くもの（合計符・待ちの形の練習の入口） */
  readonly fuPractice?: ReactNode;
}): readonly ResultBreakdownSection[] {
  const t = useTranslations("agariScore");
  const tYakuNames = useTranslations("yakuNames");
  const tFuReason = useTranslations("challenge.fuBreakdown");
  return buildScoreResultBreakdownSections(tabs, answer, hanDisplay, t).map(
    ({ kind, table }): ResultBreakdownSection => ({
      kind,
      content: (
        <>
          <ResultBreakdownTable
            items={labelScoreResultBreakdownItems(
              kind,
              table.items,
              fuDetails,
              {
                tYakuNames,
                tFuReason,
              },
            )}
            total={table.total}
            suffix={table.suffix}
            roundedTotal={table.roundedTotal}
            onOpenYakuList={table.opensYakuList ? onOpenYakuList : undefined}
          />
          {kind === "fu" && fuPractice}
        </>
      ),
    }),
  );
}
