import { createContext, useContext, useMemo, type ReactNode } from "react";

interface BoardBleed {
  readonly bleed: boolean;
  readonly flushTop: boolean;
  /** 解答中の画面の中か（`BoardBleedProvider` の内側。手牌の列の中も含む） */
  readonly session: boolean;
  /** 手牌を大きくしてよい倍率の上限（{@link useHandMaxScale}） */
  readonly handMaxScale: number;
}

const BoardBleedContext = createContext<BoardBleed>({
  bleed: false,
  flushTop: false,
  session: false,
  handMaxScale: 1,
});

/**
 * 配下の出題盤面を画面端まで広げる
 * 盤面フルブリード
 *
 * チャレンジとトレーニングは牌に幅を回すため、手牌の盤面を左右の画面端まで
 * 広げる（web の `mobileFrame="fullBleed"`）。説明画面の見本や結果の一覧に
 * 置く盤面は地の文と幅を揃えて内側に収める。盤面はどちらの画面にも置かれる
 * ので、置き場所（シェル）がこれで包んで伝える。
 *
 * `flushTop` は「盤面が本文の先頭にある」ことを伝える（トレーニング・和了形 /
 * 聴牌形の点数計算。チャレンジは上に時計の行がある）。手牌の帯はそのとき
 * 本文の上の余白を打ち消してヘッダーの直下に付く — 左右だけ端まで届き、
 * 上にだけ白い帯が残ると、詰め損ねた隙間に見えるため。盤面の先頭が問題文や
 * 枠の練習（雀頭の符・待ちの符等）は手牌の帯を持たないので、余白はそのまま残る。
 * 手牌の帯を持つ盤面は、それを先頭に置くこと（2 番目以降に置くと、上の要素に
 * 食い込む）。
 */
export function BoardBleedProvider({
  flushTop = false,
  children,
}: {
  readonly flushTop?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <BoardBleedContext
      value={{ bleed: true, flushTop, session: true, handMaxScale: 1 }}
    >
      {children}
    </BoardBleedContext>
  );
}

/**
 * 解答中の画面で、手牌を横に並べた列の中に置く
 * 手牌の列
 *
 * 列の中の手牌は画面端まで広げず、角を丸めた枠に収める（左右の端が窓の端ではなく
 * 列の端なので、帯を伸ばすと解答欄の列に食い込む）。ヘッダーの直下にも付けない。
 * 列の中では手牌の下に何も積まないので、縦の高さを気にせず `handMaxScale` まで
 * 大きくしてよい（`components/session-panes.tsx`）。
 *
 * `active` が false の間は外の置き場所をそのまま渡す。並べ方が変わっても木の
 * 形を変えない（回転で盤面を作り直さない）ため、列に置かないときも包んだまま
 * これで切り替える。
 */
export function BoardPaneProvider({
  active,
  handMaxScale,
  children,
}: {
  readonly active: boolean;
  readonly handMaxScale: number;
  readonly children: ReactNode;
}) {
  const outer = useContext(BoardBleedContext);
  const value = useMemo<BoardBleed>(
    () =>
      active
        ? { bleed: false, flushTop: false, session: true, handMaxScale }
        : outer,
    [active, handMaxScale, outer],
  );
  return <BoardBleedContext value={value}>{children}</BoardBleedContext>;
}

/**
 * 解答中の画面の中か
 *
 * 手牌と解答欄を横に並べてよいのは解答中の画面だけ（説明画面の見本・結果の一覧・
 * レッスンの確認問題は同じ盤面の部品を置いても並べない）。
 */
export function useInSession(): boolean {
  return useContext(BoardBleedContext).session;
}

/**
 * 手牌を大きくしてよい倍率の上限（既定 1。拡大しない）
 *
 * 手牌の行（`AutoScale`）は幅に合わせて縮めるが、拡大はしない。縦に積んだ画面では
 * 手牌の下に解答欄が続き、手牌が大きくなるとそのぶん解答欄が下へ押し出されるため。
 * 横に並べた手牌の列（{@link BoardPaneProvider}）だけが上限を上げる。
 */
export function useHandMaxScale(): number {
  return useContext(BoardBleedContext).handMaxScale;
}

/** 盤面を画面端まで広げる場所か */
export function useBoardBleed(): boolean {
  return useContext(BoardBleedContext).bleed;
}

/** 盤面が本文の先頭にあり、手牌の帯をヘッダーの直下に付ける場所か */
export function useBoardFlushTop(): boolean {
  return useContext(BoardBleedContext).flushTop;
}
