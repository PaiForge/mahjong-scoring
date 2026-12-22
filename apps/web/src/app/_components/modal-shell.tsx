"use client";

import { useBodyScrollLock } from "../_hooks/use-body-scroll-lock";
import { useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

import { useIsClient } from "../_hooks/use-is-client";
import {
  SHEET_DRAG_AREA_CLASSES,
  SHEET_DRAG_AREA_PROPS,
  useSheetDrag,
} from "../_hooks/use-sheet-drag";

interface ModalShellProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
  /** aria-labelledby に渡す見出し要素の id */
  readonly labelledBy?: string;
  /** aria-describedby に渡す本文要素の id */
  readonly describedBy?: string;
  /** aria-label（labelledBy を使わない場合） */
  readonly label?: string;
  /**
   * パネル（白い箱）の体裁。既定はユーザー向け画面の骨格（細枠 + 浮く層の柔らかい影）。
   * 内側の余白・子要素の間隔（p-6 / space-y-6）も体裁の一部としてここが持つ。
   * 管理画面のように別の見た目で使う場合や、ヘルプツアーのようにパネル内で
   * 独自のレイアウトを組む場合はここで丸ごと差し替える。
   */
  readonly panelClassName?: string;
  /**
   * パネルの最大幅。既定はダイアログ向けの max-w-md。
   * 表など幅が要るコンテンツではここだけ差し替える。
   */
  readonly widthClassName?: string;
  /**
   * ポータル先（body 直下）へ持ち出すスキン。
   *
   * `data-skin="plain"` は管理画面のルート要素に付いているが、モーダルは
   * body へポータルするためその配下から抜ける。管理画面で開くモーダルは
   * ここで明示的に持ち出す。
   */
  readonly skin?: "plain";
  /**
   * スマホ幅で、下端から出て引き下げで閉じられるシートにするか（既定: false）
   *
   * 説明・早見表・ヘルプツアー・選択肢の一覧のように「閉じても何も失わない」
   * モーダル（× を置くモーダルと同じ範囲）だけに付ける。確認モーダルと入力を
   * 持つダイアログは、指のひと払いで取り消し・入力の消失が起きるので付けない。
   * 見出しの行は {@link SheetDragRow} で描き、そこからも引き下げられるようにする。
   */
  readonly sheet?: boolean;
}

/**
 * パネル体裁の既定値（ユーザー向け画面の骨格）。
 *
 * 地に置かれた面は影を持たないが、モーダルは画面の上に浮く層なので
 * 細線に柔らかい影を添えてオーバーレイから離す。
 *
 * 高さは上下 1rem ずつを残して画面に収め、はみ出す分はパネルごとスクロール
 * させる。背景のスクロールは止めてあるので、上限が無いと画面より高い中身の
 * 上下に届かなくなる。
 */
const DEFAULT_PANEL_CLASS =
  "max-h-[calc(100dvh-2rem)] space-y-6 overflow-y-auto rounded-2xl border border-panel bg-card p-6 shadow-xl";

/**
 * 見出し・本文・ボタンを縦に積み、本文だけをスクロールさせるモーダルのパネル
 *
 * 見た目は既定のパネルと同じ。本文の段に `min-h-0 overflow-y-auto` を付けて使う。
 */
export const SECTIONED_PANEL_CLASS =
  "flex max-h-[calc(100dvh-2rem)] flex-col gap-6 rounded-2xl border border-panel bg-card p-6 shadow-xl";

/**
 * スマホ幅でシートにするときにパネルへ重ねるクラス
 *
 * 全幅で下端に付け、上だけを丸める。高さは画面の 85% までにして元の画面を上に
 * 残し、別のページへ移ったのではなく一時的に重ねたものだと分かるようにする
 * （アプリの `BottomSheet` と同じ割合）。
 */
const SHEET_PANEL_CLASS =
  "relative max-md:mx-0 max-md:max-h-[85dvh] max-md:max-w-none max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0 max-md:starting:translate-y-full";

/** 引き下げの戻り・送り出しと、開くときのせり上がり */
const SHEET_TRANSITION_CLASS =
  "max-md:transition-transform max-md:duration-200 max-md:ease-out motion-reduce:transition-none";

interface SheetDragRowProps {
  readonly className: string;
  readonly children: ReactNode;
}

/**
 * シートを引き下げられる見出しの行
 * 見出し行
 *
 * `sheet` を付けた {@link ModalShell} の見出しと × を包む。スマホ幅より広い画面では
 * ただの行になる。
 */
export function SheetDragRow({ className, children }: SheetDragRowProps) {
  return (
    <div
      {...SHEET_DRAG_AREA_PROPS}
      className={`${SHEET_DRAG_AREA_CLASSES} ${className}`}
    >
      {children}
    </div>
  );
}

interface SheetPanelProps {
  readonly className: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * 引き下げで閉じられるパネル
 * シートパネル
 *
 * 開いている間だけマウントされ、引き下げの位置は閉じるたびに捨てられる。
 */
function SheetPanel({ className, onClose, children }: SheetPanelProps) {
  const { handlers, style, isDragging } = useSheetDrag(onClose);

  return (
    <div
      className={`${className} ${SHEET_PANEL_CLASS} ${isDragging ? "" : SHEET_TRANSITION_CLASS}`}
      style={style}
      onClick={(e) => e.stopPropagation()}
      {...handlers}
    >
      {/* つまみ。上の余白に重ねて置き、中身の並びには加えない */}
      <div
        {...SHEET_DRAG_AREA_PROPS}
        aria-hidden
        className={`absolute inset-x-0 top-0 flex h-6 justify-center pt-1.5 md:hidden ${SHEET_DRAG_AREA_CLASSES}`}
      >
        <span className="h-1 w-9 rounded-full bg-surface-300" />
      </div>
      {children}
    </div>
  );
}

/**
 * モーダル共通シェル
 * モーダルシェル
 *
 * オーバーレイ・中央寄せパネル・Escape キーでの閉鎖・背景スクロールロックを
 * 一元化する。コンテンツ（見出し・本文・ボタン行）は children で受け取る。
 * `sheet` を付けると、スマホ幅でだけ下端のシートになる。
 *
 * 描画は `document.body` へポータルする。呼び出し元の位置に置いたままだと、
 * オーバーレイが `position: fixed` でも「その場所の兄弟要素」として扱われ、
 * 親の余白ユーティリティ（`space-y-*` は隣接する子に margin を付ける）が
 * そのまま乗る。`inset-0` と margin が両立できず高さが削られるため、
 * 画面下端に親の余白ぶんの隙間が空く。祖先に `transform` / `filter` が
 * 現れたときに fixed の基準がその祖先へ移る問題も同時に避けられる。
 */
export function ModalShell({
  isOpen,
  onClose,
  children,
  labelledBy,
  describedBy,
  label,
  panelClassName = DEFAULT_PANEL_CLASS,
  widthClassName = "max-w-md",
  skin,
  sheet = false,
}: ModalShellProps) {
  // ポータル先の document.body はサーバーには無いので、クライアントに乗るまで待つ。
  const isClient = useIsClient();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleKeyDown]);

  useBodyScrollLock(isOpen);

  if (!isOpen || !isClient) return undefined;

  const panelClasses = `mx-4 w-full ${widthClassName} ${panelClassName}`;

  return createPortal(
    <div
      data-skin={skin}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 ${
        sheet ? "max-md:items-end" : ""
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-label={label}
    >
      {sheet ? (
        <SheetPanel className={panelClasses} onClose={onClose}>
          {children}
        </SheetPanel>
      ) : (
        <div className={panelClasses} onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>,
    document.body,
  );
}
