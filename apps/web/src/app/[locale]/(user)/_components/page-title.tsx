import { isValidElement, type ReactNode } from "react";

import { PageTitleSkeleton } from "@/app/_components/page-title-skeleton";

/**
 * ページ見出しの見た目。`PageTitle`（本物）と `PageTitlePlaceholder`（読み込み中）で
 * 同じ箱にするために共有する。
 *
 * 見出しは白カードの外（地の上）に置かれる。ブランドの見出しとして
 * 深緑（primary-900）を使う。
 *
 * 高さは行ボックス（1.4em 前後）ではなく 1.5em で固定する。`action` を持つ
 * ページでも loading.tsx は `action` 無しでこの見出しを描くため、行の高さを
 * ボタンの有無で決めるとサーバー応答が届いた瞬間に見出しが動く。`action` の
 * 「?」（HelpIconButton）はこの高さに収まる大きさにしている（下の `action` 参照）。
 */
const PAGE_TITLE_CLASSES =
  "min-h-[1.5em] text-lg md:text-xl leading-normal tracking-wide font-bold text-foreground text-center";

interface PageTitleProps {
  children: React.ReactNode;
  className?: string;
  /**
   * タイトルの右隣に並べる操作要素（ヘルプボタン等）。
   * 指定時はタイトルと1グループとして中央寄せする（blindfold-chess の PageLayout 準拠）。
   * `transform` を使う配置は子孫の `position: fixed`（モーダル等）の基準を壊すため避ける。
   */
  action?: React.ReactNode;
  /**
   * タイトル帯の右端に置く操作要素（ホームの四麻 / 三麻の切り替え）。
   * 見出しは中央のまま動かさない。`action` とは併用しない。
   */
  end?: React.ReactNode;
}

export function PageTitle({
  children,
  className = "",
  action,
  end,
}: PageTitleProps) {
  const heading = (
    <h1 aria-live="polite" className={`${PAGE_TITLE_CLASSES} ${className}`}>
      {children}
    </h1>
  );

  if (end) {
    return (
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <span />
        {heading}
        {/* 切り替えは見出しの行（スマホで 27px）より少し高い。行を押し広げると
            読み込み中の見出しと高さがずれるので、はみ出す分を帯の余白へ逃がす */}
        <div className="-my-1 flex justify-end">{end}</div>
      </div>
    );
  }

  if (!action) return heading;

  return (
    <div className="flex items-center justify-center gap-2">
      {heading}
      {/* ヘルプの丸は24pxに保ち、見出しの行高（27px / 30px）に収める。 */}
      <span className="flex shrink-0 text-base">{action}</span>
    </div>
  );
}

interface PageTitlePlaceholderProps {
  /** プレースホルダ帯の幅（Tailwind の `w-*` クラス） */
  readonly width?: string;
  readonly className?: string;
}

/**
 * 読み込み中のページ見出し
 * ページ見出しプレースホルダ
 *
 * `PageTitle` と同じ箱にグレー帯を置き、実描画に切り替わっても見出しの
 * 位置が動かないようにする（CLS 0）。スケルトンはこれを使い、`PageTitle` の
 * 子に `PageTitleSkeleton` を入れない — `PageTitle` は `<h1>` なので、
 * loading.tsx のスケルトンがそれを使うと「空の h1」が本物の h1 より先に
 * HTML へ出てしまう（Suspense 境界の fallback は初期 HTML に焼き込まれる）。
 * 見出しはページに 1 つだけ、本物だけが名乗る。
 */
export function PageTitlePlaceholder({
  width = "w-48",
  className = "",
}: PageTitlePlaceholderProps) {
  return (
    <div aria-hidden="true" className={`${PAGE_TITLE_CLASSES} ${className}`}>
      <PageTitleSkeleton width={width} />
    </div>
  );
}

/** ページ見出しの席に着ける要素（本物とプレースホルダ） */
const PAGE_TITLE_TYPES: readonly unknown[] = [PageTitle, PageTitlePlaceholder];

/**
 * 子要素がページ見出しの席に着くものか判定する。
 *
 * `ContentContainer` は見出しを白カードの外（タイトル帯）へ引き上げ、
 * そのときだけカードをフルブリードの縦伸びレイアウトに切り替える。判定を
 * `PageTitle` だけに絞ると、`PageTitlePlaceholder` を使う loading.tsx が
 * 見出しなしのレイアウトへ落ちる（カードが中身の幅まで縮む）。見出しの席に
 * 着けるものはここで一括して数え、両者を同じ扱いにする。
 */
export function isPageTitleElement(node: ReactNode): boolean {
  return isValidElement(node) && PAGE_TITLE_TYPES.includes(node.type);
}
