import { z } from "zod";
import {
  isAnswerYakuId,
  judgeYakuSelection,
  scoreYakuIdOfName,
  type ScoreYakuId,
  type YakuJudgementSource,
} from "@mahjong-scoring/core";

/**
 * 利用者ごとに残す解答の記録の件数（新しい順。超えた分は保存のときに消す）
 * 役の解答記録の保持件数
 *
 * 苦手の判定は最近の解答で行う。克服した役が古い誤答で苦手のまま残らず、行数も
 * 利用者数 × この件数で頭打ちになる。
 */
export const YAKU_ANSWER_RECORD_LIMIT = 200;

/** 1 回の解答に並ぶ役の上限（選択肢の数より十分小さく、実際の解答より十分大きい） */
const MAX_YAKU_PER_LIST = 20;

const yakuIds = z
  .array(z.string().refine(isAnswerYakuId))
  .max(MAX_YAKU_PER_LIST);

/**
 * 役を選んで答えた 1 回の解答の、役ごとの結果
 * 役の解答記録
 *
 * - `correct`: 成立していて、選べた役
 * - `missed`: 成立していたが、選ばなかった役（見落とし）
 * - `wrong`: 成立していないのに選んだ役（誤選択）
 *
 * 役 ID は回答の選択肢にあるものだけ（`isAnswerYakuId`。風牌の役牌は風ごと）。
 * 盤面・点数の回答・正誤の総合は持たない — 苦手な役の分析に要るのは役ごとの結果だけで、
 * 持てば消す範囲と見せる範囲が広がる。
 *
 * @design 点数だけを答えた解答は記録しない
 * 役を選んでいない解答からは、どの役を見落としたかが分からない。点数の誤答を成立役
 * すべての誤答として数えると、役は分かっていて符を間違えた人が全役を苦手と判定される。
 */
export const yakuAnswerRecordSchema = z
  .strictObject({ correct: yakuIds, missed: yakuIds, wrong: yakuIds })
  .refine(({ correct, missed, wrong }) => {
    const all = [...correct, ...missed, ...wrong];
    return all.length > 0 && new Set(all).size === all.length;
  });

/** {@link yakuAnswerRecordSchema} の型 */
export interface YakuAnswerRecord {
  readonly correct: readonly ScoreYakuId[];
  readonly missed: readonly ScoreYakuId[];
  readonly wrong: readonly ScoreYakuId[];
}

/** 検証を通った本文を記録にする（通らなければ undefined） */
export function parseYakuAnswerRecord(
  value: unknown,
): YakuAnswerRecord | undefined {
  const parsed = yakuAnswerRecordSchema.safeParse(value);
  if (!parsed.success) return undefined;
  const ids = (names: readonly string[]) => names.filter(isAnswerYakuId);
  return {
    correct: ids(parsed.data.correct),
    missed: ids(parsed.data.missed),
    wrong: ids(parsed.data.wrong),
  };
}

/** 選択肢の役名の列を役 ID にする（ID に写せない名前は落とす。重複も落とす） */
function idsOf(names: readonly string[]): ScoreYakuId[] {
  const ids = names.flatMap((name) => {
    const id = scoreYakuIdOfName(name);
    return id !== undefined && isAnswerYakuId(id) ? [id] : [];
  });
  return [...new Set(ids)];
}

/**
 * 成立していた役と選んだ役（どちらも選択肢の役名）から記録を作る
 * 役の解答記録の組み立て
 *
 * 役の練習（役を選ぶ練習）の出題は成立役を選択肢の名前で持つので、そのまま渡せる。
 *
 * @returns 記録する役が 1 つも無ければ undefined（送らない）
 */
export function yakuAnswerRecordOfNames(
  expected: readonly string[],
  selected: readonly string[],
): YakuAnswerRecord | undefined {
  const record: YakuAnswerRecord = {
    correct: idsOf(expected.filter((name) => selected.includes(name))),
    missed: idsOf(expected.filter((name) => !selected.includes(name))),
    wrong: idsOf(selected.filter((name) => !expected.includes(name))),
  };
  return yakuAnswerRecordSchema.safeParse(record).success ? record : undefined;
}

/**
 * 記録から、出題のときに名前を見せていた役を除く
 * 題材の役の除外
 *
 * @design 役の名前を見せた出題では、その役の結果を数えない
 * 「断么九の問題」と断って出す練習では、分かっていなくても断么九を選べる。数えると、
 * 復習を 2〜3 問解いただけで見落としの割合が下がり、苦手な役から消える。見落とし・
 * 誤選択も同じ役なら除く（片方だけ残すと、割合がどちらかへ偏る）。同じ手に付いている
 * ほかの役は、見せていないので数える。
 *
 * @returns 除いた後に役が 1 つも残らなければ undefined（送らない）
 */
export function omitPromptedYaku(
  record: YakuAnswerRecord,
  prompted: readonly ScoreYakuId[],
): YakuAnswerRecord | undefined {
  const rest = (ids: readonly ScoreYakuId[]) =>
    ids.filter((id) => !prompted.includes(id));
  const omitted: YakuAnswerRecord = {
    correct: rest(record.correct),
    missed: rest(record.missed),
    wrong: rest(record.wrong),
  };
  return yakuAnswerRecordSchema.safeParse(omitted).success
    ? omitted
    : undefined;
}

/**
 * 点数計算の出題と、役の回答から記録を作る
 * 点数計算の役の解答記録
 *
 * 成立役は答え合わせと同じ判定（core の `judgeYakuSelection`）から取る。ドラは役として
 * 選ばせないので入らず、場風牌・自風牌は局面の風の役牌に引き直される。
 *
 * @param userYakus 選んだ役（選択肢の役名）。役を答えない設定の解答では呼ばない
 */
export function yakuAnswerRecordOfScore(
  source: Readonly<YakuJudgementSource>,
  userYakus: readonly string[],
): YakuAnswerRecord | undefined {
  const expected = judgeYakuSelection(source, userYakus)
    .filter(({ state }) => state !== "incorrect")
    .map(({ name }) => name);
  return yakuAnswerRecordOfNames(expected, userYakus);
}
