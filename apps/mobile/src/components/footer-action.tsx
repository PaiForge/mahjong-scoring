import { createContext, use, useId, useLayoutEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";

import { themed } from "../lib/use-theme";
import { Button } from "./button";

/**
 * 画面の下端の帯に置く主操作 1 つ分（`Screen` が描く）
 *
 * アプリの帯の規則: 帯に置くのは、その画面でいま押すべき「次の段階へ進める」
 * ボタン 1 つだけ。
 *
 * - 押して送るボタンがある回答欄（役の選択・和了形の点数計算の翻符あり・
 *   聴牌形の待ちとマス・本日の問題）は、送信を帯に置く。送れない間も隠さず
 *   押せない姿で出す（毎回同じ場所にあり、親指の位置が決まる）
 * - 選択肢を押せば送られる回答欄は、回答中に帯を出さない（選択肢そのものが
 *   送信の操作で、帯に押せないボタンを置くと押す所が 2 つに見える）
 * - 答え合わせの「次の問題へ」も帯に置く（枠が `Screen` の `footer` で渡す）
 * - 「わからない」「終了する」は本文の末尾の文字リンクのまま（押す回数の少ない
 *   補助の操作）
 * - レッスンの確認問題の「次へ」も、答えた後だけ帯に出す（選択肢を押せば答えに
 *   なるので、答える前は出さない）
 * - 聴牌形のマスは、選んでいる間は「選んだマスに当てはめる」、選んでいなければ
 *   「回答する」を帯に出す。いま押せるのはどちらか一方なので、同じ位置で
 *   入れ替える（理由は `CellsPhase`）
 */
export interface FooterAction {
  readonly label: string;
  /** 押したとき。登録した側の最新の `onPress` を呼ぶ */
  readonly onPress: () => void;
  readonly disabled?: boolean;
  /** ボタンの上に添える一言（押せない理由・選んだ数）。空文字でも行の高さを取る */
  readonly note?: string;
  readonly testID?: string;
}

/** `Screen` が子孫へ配る登録口 */
export interface FooterActionRegistry {
  readonly set: (id: string, action: FooterAction) => void;
  readonly remove: (id: string) => void;
}

/** 最寄りの `Screen` の登録口（`Screen` の外では無い） */
export const FooterActionContext = createContext<
  FooterActionRegistry | undefined
>(undefined);

/**
 * 最寄りの `Screen` の下端の帯に送信ボタンを出す（自分は何も描かない）
 * 帯の送信ボタン
 *
 * 送信ボタンは回答欄が持つが、帯は画面の枠（`Screen`）が持ち、間にトレーニング・
 * チャレンジの枠が挟まる。ヘッダーのボタン（`HeaderIconButton`）と同じく、
 * ボタンの中身だけを最寄りの `Screen` に登録し、`Screen` が帯に描く。
 * `Screen` の `footer` を渡しているとき（答え合わせの「次の問題へ」）はそちらが
 * 勝つ。登録が重なったときは後から登録したものを出す。
 *
 * `action` を `undefined` にすると登録を外す（答え合わせで止まっている間等）。
 * `onPress` は登録した時点の関数ではなく、いつも最新のものを呼ぶ。
 */
export function useFooterAction(action: FooterAction | undefined): void {
  const registry = use(FooterActionContext);
  const id = useId();
  const onPress = action?.onPress;
  const onPressRef = useRef(onPress);
  useLayoutEffect(() => {
    onPressRef.current = onPress;
  });
  const present = action !== undefined;
  const label = action?.label ?? "";
  const disabled = action?.disabled;
  const note = action?.note;
  const testID = action?.testID;
  useLayoutEffect(() => {
    if (registry === undefined) return;
    if (!present) {
      registry.remove(id);
      return;
    }
    registry.set(id, {
      label,
      disabled,
      note,
      testID,
      onPress: () => onPressRef.current?.(),
    });
  }, [registry, id, present, label, disabled, note, testID]);
  useLayoutEffect(() => {
    if (registry === undefined) return;
    return () => registry.remove(id);
  }, [registry, id]);
}

/** 帯に描く送信ボタン（一言 + 全幅のボタン） */
export function FooterActionButton({
  action,
}: {
  readonly action: FooterAction;
}) {
  const styles = useStyles();
  return (
    <View style={styles.root}>
      {action.note !== undefined && (
        <Text style={styles.note}>{action.note}</Text>
      )}
      <Button
        size="lg"
        fullWidth
        onPress={action.onPress}
        disabled={action.disabled}
        testID={action.testID}
      >
        {action.label}
      </Button>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      gap: 8,
    },
    note: {
      minHeight: 16,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 16,
      color: colors.surface500,
    },
  }),
);
