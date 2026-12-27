import type { ReactNode } from "react";

import type { CurriculumSection } from "@mahjong-scoring/features/curriculum/registry";

import {
  BULLET_CENTER_TOP_PX,
  GUIDE_LINE_LEFT_PX,
  SECTION_BULLET_SIZE_CLASS,
} from "../_lib/toc-layout";

interface TocSectionFrameProps {
  /** セクション名 */
  readonly title: string;
  /** 丸の塗りのクラス（セクションの色） */
  readonly bulletColorClass: string;
  /** セクション名の見出しレベル（目次のすぐ上にある見出しの 1 段下） */
  readonly headingLevel: 2 | 3;
  /** どの章のセクションか（丸の `data-section`）。章を持たない一覧では省く */
  readonly section?: CurriculumSection;
  /** アンカーで着地させるときの id */
  readonly id?: string;
  /** 行（`li`）の並び */
  readonly children: ReactNode;
}

/**
 * 目次の 1 セクションの枠（色の丸 + 見出し + 破線のガイド線 + 行の並び）
 * 目次セクション枠
 *
 * 章のセクション（`CurriculumTocView`）と、順路に属さない解説の一覧
 * （`TehaiPatternGuideList`）が同じ見た目で並ぶよう、枠だけを共有する。
 * 行の中身（完了の印を持つか等）は渡す側が決める。
 *
 * `<section>` にも `<ol>` にもラベルを付けない — 名前を持つ `<section>` は
 * ランドマーク（region）になり、目次のセクションの数だけランドマークが並ぶ。
 * 見出しがあれば見出しの移動で辿れる。
 */
export function TocSectionFrame({
  title,
  bulletColorClass,
  headingLevel,
  section,
  id,
  children,
}: TocSectionFrameProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section id={id} className={id === undefined ? undefined : "scroll-mt-24"}>
      <div className="relative">
        <span
          aria-hidden="true"
          data-testid="curriculum-dashed-line"
          className="pointer-events-none absolute border-l-2 border-dashed border-surface-400"
          style={{
            left: `${GUIDE_LINE_LEFT_PX}px`,
            top: `${BULLET_CENTER_TOP_PX}px`,
            bottom: `${BULLET_CENTER_TOP_PX}px`,
          }}
        />
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            data-testid="curriculum-section-bullet"
            data-section={section}
            className={`relative z-10 inline-block ${SECTION_BULLET_SIZE_CLASS} shrink-0 rounded-full border-2 border-panel ${bulletColorClass}`}
          />
          <Heading className="text-sm font-bold tracking-wide text-surface-900">
            {title}
          </Heading>
        </div>
        <ol className="flex flex-col" data-testid="curriculum-chapter-list">
          {children}
        </ol>
      </div>
    </section>
  );
}
