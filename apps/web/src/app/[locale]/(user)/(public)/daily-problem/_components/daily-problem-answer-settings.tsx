"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

import { AnswerSettingsButton } from "@/app/[locale]/(user)/(public)/practice/_components/answer-settings-button";
import { useAgariScoreSettingsStore } from "@/app/[locale]/(user)/(public)/practice/agari-score/_hooks/use-agari-score-settings-store";

interface AnswerSettingsVisibility {
  readonly isVisible: boolean;
  readonly setVisible: (isVisible: boolean) => void;
}

const AnswerSettingsVisibilityContext = createContext<AnswerSettingsVisibility>(
  { isVisible: false, setVisible: () => {} },
);

/**
 * 本日の問題の見出しと盤面をつなぐ、回答する項目の切り替えの表示状態
 * 本日の問題の回答設定の表示状態
 *
 * @design 見出しはページが `ContentContainer` の直下に置き、ボタンだけ盤面の状態を受ける
 * `ContentContainer` は直下の `PageTitle` だけをカードの外（タイトル帯）へ引き上げる。
 * 見出しを盤面（`DailyProblemBoard`）の中で描くと引き上げられず、見出しと
 * ボタンが白カードの中に入って他の練習の画面と並びが崩れる。そこで見出しは
 * ページが描き、その `action` に {@link DailyProblemAnswerSettings} を置く。出す
 * かどうか（解答前で、出題できたとき）は盤面が {@link useDailyProblemAnswerSettings}
 * で知らせる。この Provider は `ContentContainer` ごと包み、盤面と同じ key で作り直す。
 *
 * 初期値は「出す」 — 解答前の盤面がほとんどで、サーバーの HTML から見出しの右に
 * ボタンを置いておけば、ハイドレーション後に見出しが横へずれない。
 */
export function DailyProblemAnswerSettingsProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const [isVisible, setVisible] = useState(true);
  return (
    <AnswerSettingsVisibilityContext value={{ isVisible, setVisible }}>
      {children}
    </AnswerSettingsVisibilityContext>
  );
}

/** 盤面から、見出しの右の切り替えを出すかを知らせる */
export function useDailyProblemAnswerSettings(isVisible: boolean) {
  const { setVisible } = useContext(AnswerSettingsVisibilityContext);
  useEffect(() => {
    setVisible(isVisible);
  }, [isVisible, setVisible]);
}

/**
 * 本日の問題の見出しの右に置く、回答する項目の切り替え
 *
 * 和了形の点数計算の play と同じ `AnswerSettingsButton` で、同じ設定ストアへ書く。
 * 答え合わせ中は出さない（理由は `DailyProblemBoard` の TSDoc）。
 */
export function DailyProblemAnswerSettings() {
  const { isVisible } = useContext(AnswerSettingsVisibilityContext);
  if (!isVisible) return null;
  return (
    <AnswerSettingsButton
      settingsStore={useAgariScoreSettingsStore}
      isLocked={false}
    />
  );
}
