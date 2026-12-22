"use client";

import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { ModalShell, SheetDragRow } from "@/app/_components/modal-shell";
import { ModalCloseButton } from "@/app/[locale]/(user)/_components/modal-close-button";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { HelpIconButton } from "@/app/[locale]/(user)/_components/help-icon-button";

/**
 * ヘルプツアーの 1 枚
 * ツアースライド
 */
export interface HelpTourSlide {
  readonly key: string;
  readonly title: string;
  readonly caption: string;
  /** スライド本体。実物のコンポーネントを描くことで UI 変更に自動追従させる */
  readonly node: ReactNode;
}

interface HelpTourLabels {
  readonly close: string;
  readonly prev: string;
  readonly next: string;
}

interface HelpTourButtonProps {
  readonly onClick: () => void;
  /** aria-label（「この練習の進め方を見る」など） */
  readonly label: string;
}

/**
 * ヘルプツアーを開く「?」ボタン
 * ツアー起動ボタン
 *
 * 見た目は共通の {@link HelpIconButton}。設定画面の PageTitle の右端にも、
 * 出題文の横にも同じものを置く。
 */
export function HelpTourButton({ onClick, label }: HelpTourButtonProps) {
  return <HelpIconButton onClick={onClick} label={label} />;
}

interface HelpTourModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly slides: readonly HelpTourSlide[];
  readonly labels: HelpTourLabels;
}

/**
 * 練習の進め方を実物のコンポーネントで見せるカルーセルモーダル
 * ヘルプツアーモーダル
 *
 * 初回利用者向けに「開始する」後の画面を数枚のスライドで先に見せる。
 * スクリーンショットではなく実物を描画するため、UI 変更に自動追従する。
 * シェル（オーバーレイ・Escape・スクロールロック・body へのポータル）は
 * ModalShell に委譲し、パネルの中身（ヘッダー・スライド・フッター）だけを持つ。
 * 開くたびに 1 枚目へ戻る。
 */
export function HelpTourModal({
  isOpen,
  onClose,
  title,
  slides,
  labels,
}: HelpTourModalProps) {
  const [index, setIndex] = useState(0);
  const total = slides.length;
  const isFirst = index === 0;
  const isLast = index === total - 1;

  const goPrev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const goNext = useCallback(
    () => setIndex((i) => Math.min(total - 1, i + 1)),
    [total],
  );
  const close = useCallback(() => {
    setIndex(0);
    onClose();
  }, [onClose]);

  const current = slides[index];

  return (
    // ヘッダー・本文・フッターの区画をパネル自身の flex で組むため、
    // 既定のパネル体裁の余白（p-6 / space-y-6）は使わず差し替える。外枠
    // （細枠・角丸・柔らかい影）は他のモーダルと同じものを保つ — モーダルは
    // 画面の上に浮く層で、地に置かれた面とは影の有無で区別する。
    <ModalShell
      isOpen={isOpen}
      onClose={close}
      label={title}
      widthClassName="max-w-lg"
      panelClassName="flex max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-panel bg-card shadow-xl"
      sheet
    >
      {current !== undefined && (
        <>
          {/* Header */}
          <SheetDragRow className="flex items-center justify-between border-b border-panel px-5 py-3">
            <h3 className="text-base font-bold text-surface-900">{title}</h3>
            <ModalCloseButton onClick={close} label={labels.close} />
          </SheetDragRow>

          {/* Body: 見出しは px-5、スライド本体は px-2 にして牌の使える幅を最大化する */}
          <div className="overflow-y-auto py-4">
            <div className="px-5">
              <p className="mb-1 text-sm font-bold text-surface-700">
                {current.title}
              </p>
              <p className="mb-4 text-sm text-surface-500">{current.caption}</p>
            </div>
            <div className="overflow-x-auto px-2">{current.node}</div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-panel px-5 py-3">
            <button
              type="button"
              onClick={goPrev}
              disabled={isFirst}
              className="rounded-lg px-4 py-2 text-sm font-bold text-surface-600 transition-colors hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {labels.prev}
            </button>

            <div className="flex items-center gap-2" aria-hidden>
              {slides.map((s, i) => (
                <span
                  key={s.key}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    i === index
                      ? "bg-selected ring-1 ring-inset ring-selected-ring"
                      : "bg-surface-300"
                  }`}
                />
              ))}
            </div>

            {isLast ? (
              <Button size="sm" onClick={close}>
                {labels.close}
              </Button>
            ) : (
              <Button size="sm" onClick={goNext}>
                {labels.next}
              </Button>
            )}
          </div>
        </>
      )}
    </ModalShell>
  );
}
