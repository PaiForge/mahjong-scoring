"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFuHanOrder } from "@/app/_hooks/use-display-settings-store";
import {
  buildScoreBreakdownTabs,
  scoreBreakdownTabLabel,
} from "@mahjong-scoring/features/results/score-breakdown-tabs";
import { BreakdownPanel, type BreakdownPanelSection } from "./breakdown-panel";
import { FuBreakdownTable } from "./fu-breakdown";
import { YakuBreakdownTable } from "./yaku-breakdown";
import type { ScoreBreakdownPanelProps } from "@mahjong-scoring/features/results/breakdown-props";

/**
 * 点数系の答え合わせに添える翻数・符の内訳
 * 点数内訳パネル
 *
 * 符の内訳（{@link FuBreakdownTable}）と翻数の内訳（{@link YakuBreakdownTable}）を
 * 1 つの入口から切り替えて読ませる（器は {@link BreakdownPanel}）。模試と
 * 点数の練習のトレーニングの答え合わせ、結果ページの問題別詳細で使う。以前は 2 つの開閉を縦に積んで
 * いたが、両方開くと手牌・答え合わせの間が内訳で埋まった。
 *
 * 文言は共通の `challenge` 名前空間から引く（翻数の内訳と同じ理由で、練習
 * ごとの辞書に同じ語を持たせない）。
 *
 * 内訳の中に点数表への導線は置かない。点数表は答え合わせの正解の行（結果の
 * 問題別詳細）・「点数表で見る」の行（トレーニング・模試）から抜粋で開く。
 * 内訳の値からも開けると、同じ面の中に全体を開く入口と抜粋を開く入口が
 * 並んで動きが 2 通りになる（和了形の点数計算のスマホ幅の答え合わせも、行の
 * 下に開く内訳からは点数表を開かない）。
 *
 * 開いた表の面（`surface`）は置く側が決める（符・翻数の内訳と同じ）。模試の
 * 答え合わせの資料の面（白い枠）の中では `sunken` にして白い枠を入れ子にしない。
 */
export function ScoreBreakdownPanel({
  fu,
  yakuDetails,
  yakuNote,
  judgement,
  surface,
}: ScoreBreakdownPanelProps<ReactNode>) {
  const t = useTranslations("challenge.scoreBreakdown");
  const fuHanOrder = useFuHanOrder();

  const { tabs, initial } = buildScoreBreakdownTabs(
    fuHanOrder,
    fu,
    yakuDetails,
    judgement,
  );

  const sections = tabs.map((tab): BreakdownPanelSection =>
    tab.kind === "fu"
      ? {
          kind: tab.kind,
          tabLabel: scoreBreakdownTabLabel(tab, t),
          content: (
            <FuBreakdownTable
              details={tab.fu.details}
              answer={tab.fu.answer}
              translationNamespace="challenge.fuBreakdown"
            />
          ),
        }
      : {
          kind: tab.kind,
          tabLabel: scoreBreakdownTabLabel(tab, t),
          content: (
            <YakuBreakdownTable yakuDetails={tab.yakuDetails} note={yakuNote} />
          ),
        },
  );

  return (
    <BreakdownPanel
      title={t("toggle")}
      sections={sections}
      initialKind={initial}
      surface={surface}
    />
  );
}
