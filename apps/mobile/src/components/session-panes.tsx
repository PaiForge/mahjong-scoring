import { createContext, use, useLayoutEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { BoardPaneProvider, useInSession } from "../board/board-bleed";
import { contentColumn, SESSION_PANE_GAP, useSessionLayout } from "../layout";

/**
 * 横に並べた手牌の列で、手牌を大きくしてよい倍率の上限
 *
 * 縦に積んだ画面では手牌は倍率 1 を超えない（`AutoScale` は拡大しない）。手牌の下に
 * 解答欄が続き、手牌を大きくするとそのぶん解答欄が下へ押し出されるため。並べた
 * 列では手牌の下に何も積まないので、列の幅いっぱいまで大きくして読みやすくする。
 * 1.5 は手牌の列の最も広い幅（`SESSION_HAND_PANE_MAX_WIDTH`、720）から枠の余白を
 * 引いた幅に基準の手（464）が収まる倍率で、列の上限と合わせてある（列が上限まで
 * 広がる窓では、牌が列いっぱいになる）。牌の画像は 600×800 の PNG なので、
 * `transform: scale` で大きくしてもぼやけない。
 */
const HAND_PANE_MAX_SCALE = 1.5;

/** 最寄りの `Screen` に、横に並べる盤面があることを知らせる口 */
export interface SessionPanesRegistry {
  readonly add: () => void;
  readonly remove: () => void;
}

/** 最寄りの `Screen` の登録口（`Screen` の外では無い） */
export const SessionPanesContext = createContext<
  SessionPanesRegistry | undefined
>(undefined);

/**
 * 解答中の盤面の手牌と解答欄を、窓に合わせて並べる
 * 解答欄の並べ方
 *
 * 縦に積む（スマートフォン・縦向きのタブレット）ときは、`question` → `children` を
 * 間隔 `gap` で縦に積む。盤面がこれまで `<View style={{ gap }}>` に並べていたのと
 * 同じ形で、見た目は変わらない。
 *
 * 横に並べる（横向きのタブレット。判断は `layout/session-arrangement.ts`）ときは、
 * 左の列に `question`（手牌と、役の一覧のような出題の材料）、右の列に `children`
 * （問い・解答欄・正誤・答え合わせ）を置く。手牌を左に置くのは、両手で持った
 * タブレットの右手の下に解答欄が来て、問題を読んでから答えに目が移る向きに
 * なるため。手牌は列の中では画面端まで広げず角を丸めた枠に収め、列の幅まで
 * 大きくなる（{@link HAND_PANE_MAX_SCALE}）。
 *
 * 本文の列（640）は 2 列を並べるには狭いので、登録を受けた `Screen` が並べる
 * あいだ列を 2 列の幅まで広げ、下端の帯の中身を解答欄の列の下にそろえる。
 * 列の外へはみ出して並べる案は採らない — iOS ではスクロールの中身の枠の外に
 * 出た部分を押せない（`UIScrollView` の中身の view が自分の枠の外の点を拾わない）。
 * 広げた列のうち盤面以外（正誤の数・「わからない」・チャレンジへの誘い）は
 * {@link SessionColumn} で本文の列に収める。
 *
 * 盤面・画面は並べ方を知らない。手牌と解答欄をこの部品に渡すだけで、横に
 * 並べるかどうかは窓の大きさと置き場所（解答中の画面か。`useInSession`）で
 * ここが決める。説明画面の見本や結果の一覧に置いた盤面は並べない。
 *
 * 並べ方が変わっても（回転）木の形を変えない。外枠の向きと列の幅だけを変え、
 * 手牌と解答欄を作り直さないので、選びかけの答えが回転で消えない。
 */
export function SessionPanes({
  question,
  gap,
  children,
}: {
  /** 手牌（と出題の材料）。横に並べるときは左の列 */
  readonly question: ReactNode;
  /** 縦に積むときの間隔。横に並べるときは各列の中の間隔 */
  readonly gap: number;
  /** 問い・解答欄・正誤・答え合わせ。横に並べるときは右の列 */
  readonly children: ReactNode;
}) {
  const inSession = useInSession();
  const registry = use(SessionPanesContext);
  useLayoutEffect(() => {
    if (!inSession || registry === undefined) return;
    registry.add();
    return registry.remove;
  }, [inSession, registry]);

  const layout = useSessionLayout();
  const panes =
    inSession && layout.arrangement === "sideBySide" ? layout : undefined;

  return (
    <View style={[{ gap }, panes !== undefined && styles.row]}>
      <BoardPaneProvider
        active={panes !== undefined}
        handMaxScale={HAND_PANE_MAX_SCALE}
      >
        <View style={[{ gap }, panes && { width: panes.handPaneWidth }]}>
          {question}
        </View>
      </BoardPaneProvider>
      <View style={[{ gap }, panes && { width: panes.answerPaneWidth }]}>
        {children}
      </View>
    </View>
  );
}

/**
 * 解答中の画面で、盤面に続く本文（正誤の数・操作・誘い）を本文の列に収める
 * 本文の列
 *
 * 手牌と解答欄を横に並べるあいだ、`Screen` は本文の列を 2 列の幅まで広げる
 * （{@link SessionPanes}）。盤面以外のボタンや文はその幅に伸びると間延びするので、
 * これで包んで本文の列（640）に収める。縦に積むときは列と同じ幅なので何も変わらない。
 * 包んだ子の間隔は `gap` で渡す（`Screen` の本文の間隔と同じにすると、包む前と
 * 同じ並びになる）。
 */
export function SessionColumn({
  gap,
  children,
}: {
  readonly gap: number;
  readonly children: ReactNode;
}) {
  return <View style={[contentColumn, { gap }]}>{children}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SESSION_PANE_GAP,
  },
});
