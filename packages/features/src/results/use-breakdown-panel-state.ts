"use client";

import { useCallback, useState } from "react";

import type { BreakdownKind } from "./breakdown-tabs";

/** 内訳パネル（`BreakdownPanel`）の開閉と選んだ内訳 */
export interface BreakdownPanelState {
  /** 開いているか */
  readonly isOpen: boolean;
  /**
   * ユーザーが選んだ内訳。まだ選んでいなければ undefined（置く側の
   * `initialKind` = 間違えたほうの内訳に落ちる）
   */
  readonly chosenKind: BreakdownKind | undefined;
  /** 入口の行で開閉する */
  readonly toggle: () => void;
  /** 切り替えで内訳を選ぶ */
  readonly choose: (kind: BreakdownKind) => void;
  /**
   * 答え合わせの表の正解の値（「3翻」「40符」）から、その内訳を開く
   *
   * 閉じていれば開いてその内訳を選ぶ。開いていて既にその内訳を出して
   * いれば閉じる（同じ値をもう一度押して畳めるように）。開いていて別の
   * 内訳を出していれば、閉じずにその内訳へ切り替える。
   *
   * @param kind - 押した値の内訳
   * @param shownKind - いま出している内訳（`chosenKind` が無ければ置く側の既定）
   */
  readonly reveal: (
    kind: BreakdownKind,
    shownKind: BreakdownKind | undefined,
  ) => void;
}

/**
 * 内訳パネルの開閉と選択を持つフック
 * 内訳パネル状態
 *
 * パネルの外（答え合わせの表の正解の翻数・符）から開けるよう、状態を置く側へ
 * 持ち上げるためのもの。web とモバイルの `BreakdownPanel` は `state` を渡され
 * なければ自分でこれを呼ぶ。問題が変わったら閉じた状態に戻すのはこれまでと
 * 同じく置く側の作り直し（`key`）で、持ち上げた先ごと作り直す。
 */
export function useBreakdownPanelState(): BreakdownPanelState {
  const [isOpen, setIsOpen] = useState(false);
  const [chosenKind, setChosenKind] = useState<BreakdownKind | undefined>(
    undefined,
  );
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  const choose = useCallback((kind: BreakdownKind) => setChosenKind(kind), []);
  const reveal = useCallback(
    (kind: BreakdownKind, shownKind: BreakdownKind | undefined) => {
      if (isOpen && shownKind === kind) {
        setIsOpen(false);
        return;
      }
      setChosenKind(kind);
      setIsOpen(true);
    },
    [isOpen],
  );
  return { isOpen, chosenKind, toggle, choose, reveal };
}
