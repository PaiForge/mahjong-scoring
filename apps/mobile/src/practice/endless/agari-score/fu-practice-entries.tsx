import { useContext } from "react";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  fuBreakdownPracticeTopics,
  practiceTopicKey,
  type FuBreakdownPracticeQuestion,
} from "@mahjong-scoring/features/practice/yaku-practice";

/**
 * 符の内訳の下に置く、合計符・待ちの形の練習の入口
 * 符内訳の練習入口
 *
 * 入口を出せるのは、置く側が練習の受け皿（`YakuPracticeContext`。web の `FuPracticeEntries`）を用意した
 * 答え合わせだけ（和了形・聴牌形の点数計算、本日の問題）。結果ページや、この入口から
 * 始めた練習の中では何も出さない。候補が無い題材は枠ごと出ない（シートの側の約束）。
 * 内訳を開いたときにだけ描かれるので、残数の照会と候補の取得も開くまで走らない。
 */
export function FuPracticeEntries({
  question,
}: {
  readonly question: FuBreakdownPracticeQuestion;
}) {
  const practice = useContext(YakuPracticeContext);
  if (!practice) return null;
  return fuBreakdownPracticeTopics(question).map((topic) => (
    <practice.Sheet
      key={practiceTopicKey(topic)}
      topic={topic}
      close={() => {}}
    >
      {(entry) => entry}
    </practice.Sheet>
  ));
}
