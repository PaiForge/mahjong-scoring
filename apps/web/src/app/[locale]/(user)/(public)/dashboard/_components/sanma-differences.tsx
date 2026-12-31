"use client";

import { useState } from "react";

import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { SanmaRulesModal } from "@/app/[locale]/(user)/_components/sanma-rules-modal";
import { FOCUS_RING_CLASSES } from "@/app/_components/_lib/link-classes";

/**
 * 三麻のルールの説明（`SanmaRulesModal`）を開く行
 * 四麻との違いの行
 *
 * 行き先がページではなくモーダルなので `LinkRow` は使えない（リンクではなくボタン）。
 * 見た目は並びの行リンクにそろえる。
 */
export function SanmaDifferences({ label }: { readonly label: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className={`flex w-full items-center justify-between gap-3 rounded-panel border border-panel bg-card px-4 py-3 text-left text-sm font-bold text-foreground transition-colors hover:bg-surface-50 sm:px-5 ${FOCUS_RING_CLASSES}`}
      >
        {label}
        <span aria-hidden="true" className="shrink-0 text-surface-400">
          <ChevronRightIcon />
        </span>
      </button>
      <SanmaRulesModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
