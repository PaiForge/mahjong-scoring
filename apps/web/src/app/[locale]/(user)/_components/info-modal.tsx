"use client";

import type { ReactNode } from "react";

import { Button } from "./button";
import { ModalCloseButton } from "./modal-close-button";
import { ModalShell } from "@/app/_components/modal-shell";

interface InfoModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly closeLabel: string;
  readonly children: React.ReactNode;
  /**
   * 閉じるボタンの下に置く補足。本文でも主要動作でもない出口
   * （設定への導線など）を、閉じるボタンより前に割り込ませないための場所。
   *
   * 罫線で区切って出す。閉じるボタンより下にあるものが「押し忘れられた
   * 2 つ目のアクション」ではなく付録だと、位置だけでは伝わらないため。
   * 左寄せなのは、最も押される閉じるボタンの真下を空けておくため
   * （外したときに章から設定ページへ飛ばされるのは代償が大きい）。
   */
  readonly footnote?: ReactNode;
}

/**
 * パネルの体裁。ModalShell の既定と同じ見た目で、見出し・本文・ボタンを縦に積む。
 * 画面の高さを超える分は本文の段（overflow-y-auto）が受ける
 */
const PANEL_CLASS =
  "flex max-h-[calc(100dvh-2rem)] flex-col gap-6 rounded-2xl border border-panel bg-card p-6 shadow-xl";

/**
 * 情報表示モーダル
 *
 * 閉じるボタンのみを持つ汎用モーダル。
 *
 * 閉じる操作は 2 つ置く。見出しの右の × は、モーダルの閉じ方として最も
 * 見慣れた位置で、本文が長くスクロールした後でも下まで降りずに閉じられる。
 * 下端の「閉じる」ボタンは読み終えた指の先にある出口で、初期フォーカスも
 * こちらに置く（× に置くとフォーカスリングが見出しの横に出て目を引く）。
 * どちらも同じ `closeLabel` を名乗り、× は aria-label で読ませる。
 *
 * 画面に収まらない本文は、見出しとボタンを残して本文だけをスクロールさせる。
 * パネルごとスクロールさせると、下端のボタンの初期フォーカスに引かれて
 * 開いた時点で末尾まで送られ、本文の頭が見えない。本文の枠は左右の負の余白で
 * パネルの端まで広げ（スクロールバーを端に寄せ、フォーカスリングを切らない）、
 * 下の `pb-2` で末尾のリンクの下線が切れるのを防ぐ。
 *
 * シェル（オーバーレイ・Escape・スクロールロック）は ModalShell に委譲する。
 */
export function InfoModal({
  isOpen,
  onClose,
  title,
  closeLabel,
  children,
  footnote,
}: InfoModalProps) {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      label={title}
      panelClassName={PANEL_CLASS}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold text-surface-900">{title}</h3>
        <ModalCloseButton onClick={onClose} label={closeLabel} />
      </div>
      <div className="-mx-6 -mb-2 min-h-0 overflow-y-auto px-6 pb-2 text-sm leading-relaxed text-surface-700">
        {children}
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose} autoFocus>
          {closeLabel}
        </Button>
      </div>
      {footnote !== undefined && (
        <div className="border-t border-panel pt-4 text-xs">{footnote}</div>
      )}
    </ModalShell>
  );
}
