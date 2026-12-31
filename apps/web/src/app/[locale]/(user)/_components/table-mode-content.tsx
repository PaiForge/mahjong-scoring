"use client";

import type { ReactNode } from "react";

import { useTableMode } from "@/app/_hooks/use-table-mode";

interface TableModeContentProps {
  /** 四麻のあいだ出す中身。サーバーの HTML にも載る */
  readonly yonma?: ReactNode;
  /** 三麻のあいだ出す中身 */
  readonly sanma?: ReactNode;
}

/**
 * 今の対局の形式に合わせて、サーバーで描いた 2 通りの中身の片方を出す
 * 形式別の中身
 *
 * モードは端末にあってサーバーからは読めないので、両方をサーバーで描いて渡し、
 * ここでは選ぶだけにする。片方だけ渡せば、その形式のときだけ出る。
 */
export function TableModeContent({ yonma, sanma }: TableModeContentProps) {
  return useTableMode().tableFormat === "sanma" ? sanma : yonma;
}
