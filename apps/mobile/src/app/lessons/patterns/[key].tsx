import { useLocalSearchParams } from "expo-router";

import { TehaiPatternGuideScreen } from "../../../lessons/patterns/tehai-pattern-guide-screen";

/**
 * 手牌パターンの解説
 *
 * @description
 * 点数を間違えやすい手牌の形 1 つの解説（web の `/lessons/patterns/<key>`）。
 * 答え合わせの注意書きの 1〜2 文では言えない「なぜそうなるか」を、定義・牌姿の
 * 例・全組み合わせの表で読ませる。順路のレッスンではないので、確認問題も完了も
 * 持たず、進捗にも数えない。解説を持つ形は features の `TEHAI_PATTERN_GUIDES`。
 *
 * @flow
 * 1. レッスンの目次（タブ）の末尾の一覧、お知らせの本文のリンクから開く
 *    （答え合わせの注意書きからは、盤面を離れないようその場のシートで同じ本文を読む）
 * 2. 読み終えたら、あわせて読むレッスンへ進むか、戻るで開いた画面へ帰る
 */
export default function TehaiPatternGuidePage() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  return <TehaiPatternGuideScreen patternKey={key} />;
}
