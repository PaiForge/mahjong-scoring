import { useTranslations } from "use-intl";
import {
  buildScoreBreakdownTabs,
  scoreBreakdownTabLabel,
} from "@mahjong-scoring/features/results/score-breakdown-tabs";

import { useFuHanOrder } from "../../hooks/use-display-settings-store";
import { BreakdownPanel, type BreakdownPanelSection } from "./breakdown-panel";
import { FuBreakdownTable } from "./fu-breakdown";
import { YakuBreakdownTable } from "./yaku-breakdown";
import type { ScoreBreakdownPanelProps } from "@mahjong-scoring/features/results/breakdown-props";

/**
 * 点数系の答え合わせに添える翻数・符の内訳（web の `ScoreBreakdownPanel`）
 * 点数内訳パネル
 *
 * 符の内訳と翻数の内訳を 1 つの入口から切り替えて読ませる（器は
 * {@link BreakdownPanel}）。模試と点数の練習のトレーニングの答え合わせ、結果の
 * 問題別詳細で使う。
 * 文言は共通の `challenge` 名前空間から引く。
 *
 * 内訳の中に点数表への導線は置かない（web と同じ）。点数表は答え合わせの
 * 正解の行（結果の問題別詳細）・「点数表で見る」の行（トレーニング・模試）
 * から抜粋で開く。内訳の値からも開けると、同じ面の中で全体を開く入口と
 * 抜粋を開く入口が並び、動きが 2 通りになる。
 * 開いた表の面（`surface`）は置く側が決める（符・翻数の内訳と同じ）。
 */
export function ScoreBreakdownPanel({
  fu,
  yakuDetails,
  yakuNote,
  judgement,
  surface,
  testID,
}: ScoreBreakdownPanelProps & { readonly testID?: string }) {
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
      testID={testID}
    />
  );
}
