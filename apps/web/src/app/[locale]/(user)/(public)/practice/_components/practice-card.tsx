import Link from "next/link";
import type { ReactNode } from "react";
import { BeltPill } from "@/app/[locale]/(user)/_components/belt-pill";
import { BookIcon } from "@/app/[locale]/(user)/_components/icons/book-icon";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { PracticeIcon } from "@/app/[locale]/(user)/_components/icons/practice-icon";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import type { RankSlug } from "@mahjong-scoring/features/ranks/registry";
import type { PracticeMenuType } from "@mahjong-scoring/features/practice-menu-types";
import type { PracticeCardVisual as CardVisual } from "@mahjong-scoring/features/practice/card-visual";
import { PracticeCardVisual } from "./practice-card-visual";

interface PracticeCardProps {
  /**
   * 「何を見て何を答えるか」を写した例示の帯。`practiceCardVisual()` で
   * 組み立てる。一覧に並ぶ練習はすべて持つ。
   *
   * 説明文を置かないのはこの帯があるため。「雀頭（アタマ）の牌種に応じた
   * 符を答える練習」は、練習名と帯が並んだ時点で読む必要が無くなる。
   */
  visual?: CardVisual;
  href: string;
  title: string;
  /**
   * 練習名の前に置くアイコンの練習種別。マイレコードの練習の選択と同じ絵で、
   * 一覧で見た練習を記録の側でも絵で見つけられる
   */
  menuType: PracticeMenuType;
  /**
   * その練習が身につける段級位。どの級の範囲にも入らない練習は undefined で、
   * ピルを出さない（「級なし」を表すラベルは出さない — 空白のままの方が、
   * 級を持つカードの側が読み取りやすい）。
   *
   * ピルは押せる。「この練習は4級のため」と名乗っておいて 4級 が何なのかを
   * 見に行けないと、ラベルが飾りになる。行き先はその級の詳細ページ
   * （`rankHref`。合格基準・前提の章・試験への導線が揃っている）。
   */
  rank?: {
    readonly slug: RankSlug;
    readonly label: string;
    readonly href: string;
    /** リンクのアクセシブル名（「4級の合格基準を見る」） */
    readonly ariaLabel: string;
  };
  /** カードの行き先を表すリンクの文言（「くわしく見る」） */
  detailLabel: string;
  learnHref?: string;
  /** 教本アイコンのアクセシブル名（「教本を読む」）。アイコンに文字は添えない */
  learnLabel?: string;
  /** 下段の左に置く印（「挑戦済み」）。右端の「くわしく見る」の位置は変えない */
  footerStart?: ReactNode;
}

export function PracticeCard({
  visual,
  href,
  title,
  menuType,
  rank,
  detailLabel,
  learnHref,
  learnLabel,
  footerStart,
}: PracticeCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-panel border border-panel bg-white p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          {/* アイコンは字の色（墨）ではなく補助面の濃い緑。名前より一段控えて、
              名前を読む前に絵で練習を見分けさせる */}
          <h3 className="flex items-center gap-1.5 text-base font-bold text-surface-900">
            <PracticeIcon
              menuType={menuType}
              className="size-5 shrink-0 text-brand-subtle-foreground"
            />
            <span>{title}</span>
          </h3>
          {/* 教本アイコンと段級位ピルは同じ「練習名に添うもの」なので右端に
              まとめる。どちらもリンクのため、間隔は押し間違いが起きない
              幅（gap-3 = 12px）を取る */}
          <div className="flex shrink-0 items-center gap-3">
            {learnHref && learnLabel && (
              // 丸で囲むのは押せることを示すため。アイコンだけを地に置くと
              // 見出しの装飾に見える。枠を淡い細線に留めるのは
              // 隣の段級位ピルが枠を持たないため（`BeltPill` の TSDoc 参照）
              <Link
                href={learnHref}
                aria-label={learnLabel}
                title={learnLabel}
                className="flex size-8 items-center justify-center rounded-full border border-panel text-surface-400 transition-colors hover:border-surface-400 hover:text-surface-700"
              >
                <BookIcon className="size-4" />
              </Link>
            )}
            {rank && (
              <BeltPill
                slug={rank.slug}
                label={rank.label}
                href={rank.href}
                ariaLabel={rank.ariaLabel}
              />
            )}
          </div>
        </div>
        {visual && <PracticeCardVisual visual={visual} />}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        {/* 印が無くても左の箱を置き、「くわしく見る」を右端に保つ */}
        <div className="min-w-0">{footerStart}</div>
        <Link
          href={href}
          className={`flex items-center text-sm font-bold ${TEXT_LINK_CLASSES}`}
        >
          {detailLabel}
          <ChevronRightIcon className="ml-1 size-4" />
        </Link>
      </div>
    </div>
  );
}
