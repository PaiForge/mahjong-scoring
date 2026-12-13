import { StyleSheet, View } from "react-native";
import {
  HAI_SM_HEIGHT,
  REFERENCE_HAND_WIDTH,
} from "@mahjong-scoring/features/board/hand-layout";

import { AGARI_LABEL_HEIGHT } from "../../board/tehai-hand";
import { AutoScale } from "../../components/auto-scale";
import { Screen, SCREEN_CONTENT_PADDING_TOP } from "../../components/screen";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../../components/skeleton";
import { useContentColumnMargin } from "../../layout";
import { borderWidth } from "../../lib/theme";

/** 回答欄の選択肢の形（列 × 行） */
const CHOICE_COLUMNS = 3;
const CHOICE_ROWS = 4;

interface EndlessBoardSkeletonProps {
  /**
   * 手牌の上に和了牌の名札（ツモ / ロン）の行を取るか。和了形は取り、和了牌の
   * 無い聴牌形は取らない（手牌の帯の高さを本物とそろえる）
   */
  readonly agariLabel: boolean;
}

/**
 * 無限訓練の盤面の読み込み中の形（web の `ScoreBoardSkeletonFrame`）
 * 無限訓練盤面スケルトン
 *
 * 和了形・聴牌形の点数計算は、問題を作る前に回数制限の問い合わせを 1 回挟む
 * （ログイン中の iOS はサーバーへの 1 往復）。その間に何も描かないと、白い
 * 画面の上端に正誤カウンタだけが出て、問題が届いたときに盤面が割り込んで
 * 押し下げる。手牌の帯と回答欄の位置に同じ並びの灰色の形を出しておく。
 *
 * 手牌の帯は本物（`TehaiDisplay` の全幅・先頭の形）と同じ余白・同じ
 * {@link AutoScale} の行で組み、端末の幅が変わっても高さが一致する。回答欄は
 * 設定（役・翻・符を問うか、点数の入力の形）で高さが変わるので、点数の選択肢の
 * 格子で代表させる — 下の正誤カウンタは問題が届いたときに動きうる。
 */
export function EndlessBoardSkeleton({
  agariLabel,
}: EndlessBoardSkeletonProps) {
  // 本物の帯と同じく、広い窓では本文の列の外まで伸ばす
  const columnMargin = useContentColumnMargin();
  return (
    <SkeletonGroup style={styles.root} testID="endless-board-skeleton">
      <SkeletonBlock
        style={[
          styles.board,
          columnMargin > 0 && {
            marginHorizontal: styles.board.marginHorizontal - columnMargin,
            paddingHorizontal: styles.board.paddingHorizontal + columnMargin,
          },
        ]}
      >
        <View style={styles.infoRow}>
          <AutoScale
            referenceWidth={REFERENCE_HAND_WIDTH}
            naturalHeight={HAI_SM_HEIGHT}
            anchor="top"
          >
            <View />
          </AutoScale>
        </View>
        <AutoScale
          referenceWidth={REFERENCE_HAND_WIDTH}
          naturalHeight={HAI_SM_HEIGHT + (agariLabel ? AGARI_LABEL_HEIGHT : 0)}
        >
          <View />
        </AutoScale>
      </SkeletonBlock>

      <View style={styles.answer}>
        <SkeletonText fontSize={14} width="40%" />
        <View style={styles.choices}>
          {Array.from({ length: CHOICE_ROWS }, (_, row) => (
            <View key={row} style={styles.choiceRow}>
              {Array.from({ length: CHOICE_COLUMNS }, (__, column) => (
                <SkeletonBlock key={column} style={styles.choice} />
              ))}
            </View>
          ))}
        </View>
      </View>
    </SkeletonGroup>
  );
}

/**
 * 手牌の見せ方が決まるまでの無限訓練の画面
 * 無限訓練準備中画面
 *
 * 盤面と同じ見出し・閉じるボタンに、盤面の読み込み中の形を載せる。この後に
 * 続く回数制限の待ち（盤面の側が同じ形を出す）と見た目を変えない — 中央の
 * 回るアイコンを挟むと、開いてから問題が出るまでに画面が 2 回入れ替わる。
 */
export function EndlessBoardPreparingScreen({
  title,
  agariLabel,
}: EndlessBoardSkeletonProps & { readonly title: string }) {
  return (
    <Screen title={title} back backIcon="close">
      <EndlessBoardSkeleton agariLabel={agariLabel} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // 盤面の `board` と同じ間隔（手牌の帯 → 回答欄）
  root: {
    gap: 24,
  },
  // `TehaiDisplay` の全幅・先頭の形（左右は画面端まで、上はヘッダーの直下）。
  // 下の線のぶんも高さに含める
  board: {
    marginHorizontal: -16,
    marginTop: -SCREEN_CONTENT_PADDING_TOP,
    borderRadius: 0,
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 12 + borderWidth.panel,
  },
  infoRow: {
    marginBottom: 12,
  },
  answer: {
    gap: 12,
  },
  choices: {
    gap: 8,
  },
  choiceRow: {
    flexDirection: "row",
    gap: 8,
  },
  choice: {
    flex: 1,
    height: 48,
  },
});
