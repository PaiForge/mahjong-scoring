"use client";

import { useTranslations } from "next-intl";
import { DEFAULT_SANMA_RULE_ID, HaiKind } from "@mahjong-scoring/core";
import { useTableMode } from "@/app/_hooks/use-table-mode";
import { TehaiDisplay } from "../../_components/tehai-display";
import { buildDemoTehai } from "@mahjong-scoring/features/board/demo-tehai";
import { QuestionPrompt } from "../../_components/question-prompt";
import { YakuSelectList } from "./yaku-select-list";
import { YakuSelectedChips } from "./yaku-selected-chips";

/**
 * デモ用の固定例: 断么九 + 一盃口
 * 234p 234p 678p 345s + 8s 単騎待ち（ロン）。単騎待ちのため平和は不成立。
 *
 * 四麻と三麻で同じものを見せるため、三麻の卓に無い二萬〜八萬を使わない。
 */
export const YAKU_DEMO_TEHAI = buildDemoTehai([
  HaiKind.PinZu2,
  HaiKind.PinZu3,
  HaiKind.PinZu4,
  HaiKind.PinZu2,
  HaiKind.PinZu3,
  HaiKind.PinZu4,
  HaiKind.PinZu6,
  HaiKind.PinZu7,
  HaiKind.PinZu8,
  HaiKind.SouZu3,
  HaiKind.SouZu4,
  HaiKind.SouZu5,
  HaiKind.SouZu8,
  HaiKind.SouZu8,
]);

/**
 * デモの和了状況。実際の出題と同じくリーチの有無とドラ表示牌を盤面に出す
 * （どちらもこの練習の出題では必ず提示される）。
 *
 * ドラは役ではないので選ぶ役は変わらない。表示牌は手牌に乗らない一索
 * （ドラは二索）にして、ドラを役と取り違えたまま数える余地を残さない。
 */
export const YAKU_DEMO_CONTEXT = {
  bakaze: HaiKind.Ton,
  jikaze: HaiKind.Nan,
  agariHai: HaiKind.SouZu8,
  isTsumo: false,
  isRiichi: false,
  doraMarkers: [HaiKind.SouZu1],
} as const;

/** {@link YAKU_DEMO_CONTEXT} の三麻版（盤面に「三麻」を出す） */
export const YAKU_DEMO_SANMA_CONTEXT = {
  ...YAKU_DEMO_CONTEXT,
  sanma: { rule: DEFAULT_SANMA_RULE_ID, nukiPeiCount: 0 },
} as const;

/** この手で成立している役。全役の一覧の中で選択済みにして見せる */
export const YAKU_DEMO_SELECTED: ReadonlySet<string> = new Set([
  "断么九",
  "一盃口",
]);

const noop = () => {};

/**
 * 役判定練習の「問題方式」ビジュアルデモ
 * 役判定 遊び方デモ
 *
 * 実際の出題盤面（手牌の提示と役の複数選択）を、出題時（未回答）のまま
 * 静的に再現する。三麻のモードでは三麻の盤面を見せる。
 */
export function YakuHowToPlay() {
  const t = useTranslations("yaku");
  const { sanmaRule } = useTableMode();

  return (
    <div className="space-y-4">
      <TehaiDisplay
        tehai={YAKU_DEMO_TEHAI}
        context={
          sanmaRule === undefined ? YAKU_DEMO_CONTEXT : YAKU_DEMO_SANMA_CONTEXT
        }
      />

      {/* Instruction */}
      <QuestionPrompt>{t("selectYaku")}</QuestionPrompt>

      {/* 選択欄（出題時と同じ形。押せないよう disabled で静止させる） */}
      <YakuSelectList
        selected={YAKU_DEMO_SELECTED}
        sanmaRule={sanmaRule}
        disabled
        preview
        onToggle={noop}
      />

      <YakuSelectedChips
        selected={YAKU_DEMO_SELECTED}
        sanmaRule={sanmaRule}
        disabled
        onRemove={noop}
      />
    </div>
  );
}
