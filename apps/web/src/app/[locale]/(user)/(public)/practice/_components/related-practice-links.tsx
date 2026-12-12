"use client";

import type { ReactNode } from "react";
import {
  useRelatedPracticeLinks,
  type RelatedPracticeSource,
} from "@mahjong-scoring/features/practice/use-related-practice-links";
import { FOCUS_RING_CLASSES } from "@/app/_components/_lib/link-classes";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { TileSet } from "@/app/[locale]/(user)/_components/tile-set";
import { clientNavTarget } from "@/i18n/translated-publications";
import { TehaiHand } from "../../_components/tehai-hand";
import { usePageLocale } from "../_hooks/use-page-locale";
import { PracticeNavLink } from "./practice-nav-link";

/**
 * 注意書きの「次に解く」（関連問題のカード）
 * 関連問題のカード
 *
 * 注意書きを開いた面の下の段に、同じ聴牌形から作った問題をカードで並べる。
 * 上の段（形の説明）とは区切り線と小見出しで分け、読む所と次の行き先を分ける。
 *
 * カードは行き先の盤面を麻雀卓の緑の上に小さく描き、その下に何を解くかと
 * 行き先の練習の名前を置く（練習一覧の「もっと解く」のカードと同じ組み方）。
 * 文字のリンクだけでは、白のように無地の牌が空の枠に見え、「待ちをまとめて解く」が
 * 別の練習（聴牌形の点数計算）へ移ることも伝わらない。1 問だけ解くカードは
 * 手牌と和了牌（ツモ・ロンの印付き）、まとめて解くカードは和了牌を持たない
 * 13 枚と待ちの並びで、押す前に違いが絵で分かる。盤面は飾りなので読み上げない
 * （何を解くかは文字が言う）。
 *
 * カードは 1 列に積む。盤面は幅に合わせて縮むので、2 列に割ると牌が読めない
 * 大きさになる。カード全体が押せる面で、右端の矢印で示す。緑の文字は使わない
 * （緑はボタンの塗りの色。`src/app/CLAUDE.md`「色の役割」）。正解はここに表示しない。
 */
export function RelatedPracticeLinks({
  source,
}: {
  readonly source: RelatedPracticeSource;
}) {
  const model = useRelatedPracticeLinks(source);
  const locale = usePageLocale();
  if (model.agari.length === 0 && !model.tenpai) return undefined;
  return (
    <section className="space-y-3 border-t border-surface-200 pt-4">
      <h3 className="text-sm font-bold text-surface-900">{model.heading}</h3>
      <ul className="space-y-2">
        {model.agari.map((card) => (
          <li key={card.href}>
            <RelatedPracticeCard
              href={card.href}
              locale={locale}
              label={card.label}
              practiceName={card.practiceName}
              board={
                <TehaiHand
                  tehai={card.tehai}
                  agariHai={card.hai}
                  agariLabel={card.agariLabel}
                />
              }
            />
          </li>
        ))}
        {model.tenpai && (
          <li>
            <RelatedPracticeCard
              href={model.tenpai.href}
              locale={locale}
              label={model.tenpai.label}
              practiceName={model.tenpai.practiceName}
              board={
                <>
                  <TehaiHand tehai={model.tenpai.tehai} />
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white/70">
                      {model.tenpai.waitsLabel}
                    </span>
                    {/* 手牌は幅に合わせて縮むので、待ちは一段小さく置いて手牌より目立たせない */}
                    <TileSet tiles={model.tenpai.waits} size="xs" />
                  </div>
                </>
              }
            />
          </li>
        )}
      </ul>
    </section>
  );
}

/** 盤面・何を解くか・行き先の練習の名前を持つ、押せるカード 1 枚 */
function RelatedPracticeCard({
  href,
  locale,
  label,
  practiceName,
  board,
}: {
  readonly href: string;
  readonly locale: ReturnType<typeof usePageLocale>;
  readonly label: string;
  readonly practiceName: string;
  readonly board: ReactNode;
}) {
  return (
    <PracticeNavLink
      navTarget={clientNavTarget(href, locale)}
      className={`group block overflow-hidden rounded-panel border border-panel bg-white transition-colors hover:bg-surface-50 ${FOCUS_RING_CLASSES}`}
    >
      <div
        aria-hidden="true"
        className="flex flex-col gap-2 bg-primary-800 px-3 py-2.5"
      >
        {board}
      </div>
      <div className="flex min-h-11 items-center gap-3 px-3 py-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-surface-900">
            {label}
          </span>
          <span className="block text-xs text-surface-500">{practiceName}</span>
        </span>
        <ChevronRightIcon className="size-4 shrink-0 text-surface-400 group-hover:text-foreground" />
      </div>
    </PracticeNavLink>
  );
}
