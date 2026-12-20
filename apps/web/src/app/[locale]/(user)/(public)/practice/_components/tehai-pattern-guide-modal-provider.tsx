"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { TehaiPatternKey } from "@mahjong-scoring/core";

import { InfoModal } from "@/app/[locale]/(user)/_components/info-modal";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";

/** モーダルに出す解説 1 件（サーバーで文言と張る先を解決済み） */
export interface TehaiPatternGuidePreview {
  /** 形の名前（解説ページの h1 と同じ） */
  readonly title: string;
  /** 解説の要点（サーバーで描いた要素） */
  readonly digest: ReactNode;
  /** 解説ページの href（ページの言語の公開 URL） */
  readonly href: string;
}

interface GuideModalContextValue {
  /** その形の解説を開く。プレビューを持たない形なら何もしない */
  readonly openGuide: (key: TehaiPatternKey) => void;
  /** その形のプレビューを持っているか */
  readonly hasGuide: (key: TehaiPatternKey) => boolean;
}

const GuideModalContext = createContext<GuideModalContextValue | undefined>(
  undefined,
);

/**
 * 最寄りの解説モーダルの操作口を返す
 * 解説モーダル参照
 *
 * プロバイダの外では undefined を返し、リンクは解説ページへの素の遷移に落ちる。
 */
export function useTehaiPatternGuideModal():
  GuideModalContextValue | undefined {
  return useContext(GuideModalContext);
}

interface TehaiPatternGuideModalProviderProps {
  /** 配下の注意書きが開ける解説（手牌パターンのキーで引く） */
  readonly guides: Readonly<
    Partial<Record<TehaiPatternKey, TehaiPatternGuidePreview>>
  >;
  readonly viewPageLabel: string;
  readonly closeLabel: string;
  readonly children: ReactNode;
}

/**
 * 配下の注意書きが共有する、手牌パターンの解説のモーダル
 * 手牌パターン解説モーダル
 *
 * 答え合わせの注意書きの「この形の解説を読む」は、解説ページへ直接送らずに
 * このモーダルを開く。用語リンクが意味のモーダルを挟むのと同じ扱いで、要点
 * （定義と表）をその場で確かめてトレーニングへ戻る人と、トレーニングを離れて
 * 全文を読む人（モーダルの中の「解説ページを見る」）の両方を通す。
 * トレーニングは記録を持たないので、答え合わせから直接ページへ送ると、戻っても
 * 同じ問題は無い。
 *
 * 中身はサーバーで描いた要素を受け取る。解説の辞書（`tehaiPatternGuides`）は
 * サーバーでしか読まないため。
 */
export function TehaiPatternGuideModalProvider({
  guides,
  viewPageLabel,
  closeLabel,
  children,
}: TehaiPatternGuideModalProviderProps) {
  const [activeKey, setActiveKey] = useState<TehaiPatternKey | undefined>(
    undefined,
  );
  const value = useMemo<GuideModalContextValue>(
    () => ({
      openGuide: (key) => {
        if (guides[key]) setActiveKey(key);
      },
      hasGuide: (key) => Boolean(guides[key]),
    }),
    [guides],
  );
  const active = activeKey === undefined ? undefined : guides[activeKey];

  return (
    <GuideModalContext value={value}>
      {children}
      <InfoModal
        isOpen={active !== undefined}
        onClose={() => setActiveKey(undefined)}
        title={active?.title ?? ""}
        closeLabel={closeLabel}
      >
        {active !== undefined && (
          <div className="space-y-3">
            {active.digest}
            {/* ページごと読み込む素のリンク。盤面を離れることを自分で選ぶ出口 */}
            <a href={active.href} className={TEXT_LINK_CLASSES}>
              {viewPageLabel}
            </a>
          </div>
        )}
      </InfoModal>
    </GuideModalContext>
  );
}
