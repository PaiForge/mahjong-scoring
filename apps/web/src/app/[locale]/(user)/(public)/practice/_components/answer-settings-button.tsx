"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FOCUS_RING_CLASSES } from "@/app/_components/_lib/link-classes";
import { ModalShell, SheetDragRow } from "@/app/_components/modal-shell";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { AdjustmentsIcon } from "@/app/[locale]/(user)/_components/icons/adjustments-icon";
import { ModalCloseButton } from "@/app/[locale]/(user)/_components/modal-close-button";
import type { useAgariScoreSettingsStore } from "../agari-score/_hooks/use-agari-score-settings-store";
import { AnswerItemsToggles } from "../agari-score/_components/answer-items-toggles";

interface AnswerSettingsButtonProps {
  /**
   * 読み書きする設定ストア（和了形 / 聴牌形の点数計算のどちらか）。同じ形の
   * ストアなので和了形の型で受ける
   */
  readonly settingsStore: typeof useAgariScoreSettingsStore;
  /**
   * 答え合わせ中か（和了形 `isAnswered`・聴牌形 `phase === "result"`）。
   * 切り替えがいつ効くかの注記を出し分ける
   */
  readonly isLocked: boolean;
  /** 設定ストアの setter を呼んだ直後に呼ぶ（聴牌形はマスの段階で当てはめたマスを消す） */
  readonly onChange?: () => void;
  /** ヘルプツアーが照らすときの `data-tour-id` */
  readonly tourId?: string;
}

/**
 * 解答中に「回答する項目」を切り替えるボタンとモーダル
 * 回答する項目の切り替えボタン
 *
 * 和了形・聴牌形の点数計算の play の見出し（`PageTitle` の `action`）に置く。
 * 押すと、設定画面の「回答する項目」カードと同じトグル（{@link AnswerItemsToggles}。
 * 役 / 翻数と符 / その細目 2 つ）を持つモーダルが開く。
 *
 * - **書く先は保存した設定ストア**（和了形・聴牌形それぞれ。設定画面と同じ値）。
 *   入口が 2 つでも値が食い違わない（点数の入力方式の切り替え
 *   `ScoreInputToggleButton` が前例）。画面限りの状態にすると設定画面とずれ、
 *   次の問題・次回に残らない。細目を隠して 2 つに絞る形は、翻数と符をオンに
 *   した瞬間に保存済みの細目が黙って効くので、カードと同じ形にして説明を省く
 * - **置き場所は見出しの右**（和了形は回答中だけ出る「?」の右隣）。切り替えたいのは
 *   問題を見た直後で、回答欄より上にあり送らずに届く場所が要る。本文末尾の
 *   「わからない / 終了する」の並び（回答欄の下まで送らないと届かない）、下端の帯、
 *   関連問題のカード（ふだんの練習に効かない）、関連問題のときだけ開始前に聞く形
 *   （1 ステップ挟む）は採らない。答え合わせ中も出したままにする
 * - **切り替えが効く時点**: 答え合わせの前ならその問題から効き、入力はやり直しになる
 *   （和了形は回答欄を作り直し、聴牌形のマスの段階は当てはめたマスを全部消す）。
 *   入力を残すと、点数だけを問う設定（選んだ時点で送る）へ切り替えたとき、選び済みの
 *   点数が送られず「回答する」も無い状態になる（select は同じ値を選び直しても change が
 *   出ない）。聴牌形は旧い答え方で当てはめたマスを新しい答え方で判定すると不当に
 *   不正解になる。答え合わせ中は次の問題から効き、表示中の答え合わせは判定したときの
 *   答え方のまま（新しい答え方で描くと、問われていなかった欄が不正解に見える）。
 *   盤面はこれを `useQuestionAnswerMode` で受ける。問題を作り直さず、成績も
 *   無料枠も回答時間の計測も触らない — 切り替えは出題ではない
 * - **見た目は無彩色の細枠**（`ScoreInputToggleButton` と同じ）。記号は調整
 *   （スライダー）で、歯車（設定ページへ移ると読める）は使わない。緑は「押して
 *   始める面」と「?」の記号なので使わない。見出しの行高を変えないよう、「?」と
 *   同じ 24px に収める
 * - モーダルの中では「5翻以上も翻数で回答する」の説明を出さない（モーダルを重ねない）
 */
export function AnswerSettingsButton({
  settingsStore,
  isLocked,
  onChange,
  tourId,
}: AnswerSettingsButtonProps) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const [isOpen, setIsOpen] = useState(false);
  const label = t("answerSettings.label");
  const title = t("setup.answerItems");
  const close = () => setIsOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        data-tour-id={tourId}
        onClick={() => setIsOpen(true)}
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-surface-300 bg-card text-surface-700 transition-colors hover:bg-surface-50 ${FOCUS_RING_CLASSES}`}
      >
        <AdjustmentsIcon className="size-4" />
      </button>
      <ModalShell isOpen={isOpen} onClose={close} label={title} sheet>
        <SheetDragRow className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-bold text-surface-900">{title}</h3>
          <ModalCloseButton onClick={close} label={tCommon("close")} />
        </SheetDragRow>
        <div className="space-y-3">
          <div className="overflow-hidden rounded-panel border border-panel bg-card">
            <AnswerItemsToggles
              settingsStore={settingsStore}
              onChange={onChange}
            />
          </div>
          <p className="text-xs text-surface-600">
            {t(
              isLocked
                ? "answerSettings.noteAnswered"
                : "answerSettings.noteAnswering",
            )}
          </p>
        </div>
        <div className="flex justify-end">
          <Button onClick={close} autoFocus>
            {tCommon("close")}
          </Button>
        </div>
      </ModalShell>
    </>
  );
}
