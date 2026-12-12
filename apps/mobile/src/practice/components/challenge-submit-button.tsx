import { useFooterAction } from "../../components/footer-action";
import { useTrainingMode } from "@mahjong-scoring/features/practice/use-training-mode";

/**
 * 選んでから送る盤面の送信ボタン（web の `ChallengeSubmitButton`）
 * チャレンジ送信ボタン
 *
 * 画面の下端の帯に出す（`useFooterAction`。自分は何も描かない）。送れない間も
 * 押せない姿で帯に残す。トレーニングで回答後に止まっている間は登録を外し、
 * 帯をシェルの「次の問題へ」に譲る（web と同じく、送信と次へを並べない）。
 */
export function ChallengeSubmitButton({
  disabled,
  onPress,
  children,
  testID,
}: {
  /** ボタンが無効かどうか */
  readonly disabled: boolean;
  readonly onPress: () => void;
  /** ボタンラベル */
  readonly children: string;
  readonly testID?: string;
}): null {
  const { isHolding } = useTrainingMode();
  useFooterAction(
    isHolding ? undefined : { label: children, onPress, disabled, testID },
  );
  return null;
}
