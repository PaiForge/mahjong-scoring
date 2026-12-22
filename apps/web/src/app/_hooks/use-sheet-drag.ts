"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

import { COMPACT_VIEWPORT_QUERY } from "./use-is-compact-viewport";

/** これ以上引き下げて離したら閉じる（px） */
const CLOSE_DISTANCE = 100;

/** 距離が足りなくても、これより速く払って離したら閉じる（px/ms） */
const FLICK_VELOCITY = 0.5;

/** 払いとみなす最小の距離（px）。タップの指のぶれで閉じないための下限 */
const FLICK_MIN_DISTANCE = 20;

/** 最後の動きからこれ以上止めてから離したら、払いとみなさない（ms） */
const FLICK_MAX_PAUSE = 80;

/** 下へ送り出す動きの長さ（ms）。パネル側の `duration-200` と同じ値 */
export const SHEET_TRANSITION_MS = 200;

/** 引き下げを始められる要素（つまみ・見出しの行）の目印 */
const DRAG_AREA_SELECTOR = "[data-sheet-drag]";

/** 引き下げを始められる要素に付ける属性 */
export const SHEET_DRAG_AREA_PROPS = { "data-sheet-drag": "" } as const;

/**
 * 引き下げを始められる要素に付けるクラス
 *
 * ブラウザのスクロール判定に指を取られる（`pointercancel` になる）のを防ぐ。
 * シートになるスマホ幅だけに効かせる。
 */
export const SHEET_DRAG_AREA_CLASSES = "max-md:touch-none";

interface DragState {
  readonly pointerId: number;
  readonly startY: number;
  readonly lastY: number;
  readonly lastTime: number;
  readonly velocity: number;
}

interface SheetDrag {
  readonly handlers: {
    readonly onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    readonly onPointerMove: (e: PointerEvent<HTMLElement>) => void;
    readonly onPointerUp: (e: PointerEvent<HTMLElement>) => void;
    readonly onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  };
  readonly style: CSSProperties | undefined;
  /** 指に付いて動いている間（遷移を切るために使う） */
  readonly isDragging: boolean;
}

/**
 * 下端シートを引き下げて閉じる
 * シート引き下げ
 *
 * 引き下げを始められるのは {@link SHEET_DRAG_AREA_PROPS} を付けた要素（つまみと
 * 見出しの行）だけで、本文からは始めない。本文は自分でスクロールするので、
 * 上へ戻すつもりの指がそのまま閉じる操作になるのを避ける。
 *
 * マウスでは始めない（見出しの文字の選択とぶつかる。マウスには × と背景がある）。
 * 開いている間だけマウントする部品から呼ぶこと。閉じた後の位置を戻す処理は持たない。
 */
export function useSheetDrag(onClose: () => void): SheetDrag {
  const drag = useRef<DragState | undefined>(undefined);
  const [offset, setOffset] = useState<number | undefined>(undefined);
  const [isClosing, setIsClosing] = useState(false);

  // 送り出しの途中で親が描き直されて onClose が変わっても、計時をやり直さない
  const finishClosing = useEffectEvent(onClose);
  useEffect(() => {
    if (!isClosing) return;
    const timer = setTimeout(() => finishClosing(), SHEET_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [isClosing]);

  const release = () => {
    drag.current = undefined;
    setOffset(undefined);
  };

  return {
    handlers: {
      onPointerDown: (e) => {
        if (drag.current || isClosing || e.pointerType === "mouse") return;
        if (!(e.target instanceof Element)) return;
        // ポータルの先（重ねて開いたモーダル）のイベントも React では届くので除く
        if (!e.currentTarget.contains(e.target)) return;
        if (!e.target.closest(DRAG_AREA_SELECTOR)) return;
        if (e.target.closest("button, a")) return;
        if (!window.matchMedia(COMPACT_VIEWPORT_QUERY).matches) return;
        drag.current = {
          pointerId: e.pointerId,
          startY: e.clientY,
          lastY: e.clientY,
          lastTime: e.timeStamp,
          velocity: 0,
        };
      },
      onPointerMove: (e) => {
        const current = drag.current;
        if (current?.pointerId !== e.pointerId) return;
        const elapsed = e.timeStamp - current.lastTime;
        drag.current = {
          ...current,
          lastY: e.clientY,
          lastTime: e.timeStamp,
          velocity:
            elapsed > 0
              ? (e.clientY - current.lastY) / elapsed
              : current.velocity,
        };
        setOffset(Math.max(0, e.clientY - current.startY));
      },
      onPointerUp: (e) => {
        const current = drag.current;
        if (current?.pointerId !== e.pointerId) return;
        const distance = e.clientY - current.startY;
        const isFlick =
          distance >= FLICK_MIN_DISTANCE &&
          current.velocity >= FLICK_VELOCITY &&
          e.timeStamp - current.lastTime <= FLICK_MAX_PAUSE;
        release();
        if (distance >= CLOSE_DISTANCE || isFlick) setIsClosing(true);
      },
      onPointerCancel: (e) => {
        if (drag.current?.pointerId === e.pointerId) release();
      },
    },
    style: isClosing
      ? { translate: "0 100%" }
      : offset === undefined
        ? undefined
        : { translate: `0 ${offset}px` },
    isDragging: offset !== undefined,
  };
}
