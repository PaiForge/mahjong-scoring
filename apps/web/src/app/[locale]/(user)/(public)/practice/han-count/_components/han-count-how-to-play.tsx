"use client";

import { useTranslations } from "next-intl";
import { DemoChoiceCell } from "../../_components/demo-choice-cell";
import { HaiKind } from "@mahjong-scoring/core";
import { QuestionDisplay } from "../../agari-score/_components/question-display";
import {
  buildDemoScoreQuestion,
  defineDemoHand,
} from "@mahjong-scoring/features/board/demo-score-question";
import { QuestionPrompt } from "../../_components/question-prompt";
import {
  HAN_COUNT_OPTIONS,
  hanCountOptionLabel,
} from "@mahjong-scoring/features/practice/han-count/han-options";

/**
 * デモ用の固定例: 立直 + 門前清自摸和 + 断么九（3翻）
 * 234m 567m 345p 555s 88s（門前ツモ・リーチ）。刻子があるため平和は不成立。
 */
const DEMO_HAND = defineDemoHand({
  closed: [
    HaiKind.ManZu2,
    HaiKind.ManZu3,
    HaiKind.ManZu4,
    HaiKind.ManZu5,
    HaiKind.ManZu6,
    HaiKind.ManZu7,
    HaiKind.PinZu3,
    HaiKind.PinZu4,
    HaiKind.PinZu5,
    HaiKind.SouZu5,
    HaiKind.SouZu5,
    HaiKind.SouZu5,
    HaiKind.SouZu8,
    HaiKind.SouZu8,
  ],
  agariHai: HaiKind.SouZu8,
  isTsumo: true,
});

/**
 * デモの出題。実際の出題と同じくドラ表示牌を出し、リーチしているので
 * 裏ドラ表示牌も添える（出題は必ず両方を盤面に出す）。
 *
 * 表示牌はどちらも手牌に乗らない牌を選んでいる（一索→二索、九筒→一筒）。
 * ドラが乗ると上の 3 翻の例と食い違うため。
 */
export const HAN_COUNT_DEMO_QUESTION = buildDemoScoreQuestion({
  hand: DEMO_HAND,
  doraMarkers: [HaiKind.SouZu1],
  isRiichi: true,
  uraDoraMarkers: [HaiKind.PinZu9],
});

/**
 * 翻数即答練習の「問題方式」ビジュアルデモ
 * 翻数即答 遊び方デモ
 *
 * 実際の出題盤面（手牌の提示と翻数の選択）を、出題時（未回答）のまま
 * 静的に再現する。
 */
export function HanCountHowToPlay() {
  const t = useTranslations("hanCountChallenge");

  return (
    <div className="space-y-4">
      <QuestionDisplay question={HAN_COUNT_DEMO_QUESTION} />

      {/* Instruction */}
      <QuestionPrompt>{t("selectHan")}</QuestionPrompt>

      {/* Han options（出題時と同じ未選択の並び。余白も回答フォームと同じ） */}
      <div className="grid grid-cols-5 gap-2">
        {HAN_COUNT_OPTIONS.map((han) => (
          <DemoChoiceCell
            key={han}
            className="px-1 text-sm font-semibold whitespace-nowrap"
          >
            {hanCountOptionLabel(han, t)}
          </DemoChoiceCell>
        ))}
      </div>
    </div>
  );
}
