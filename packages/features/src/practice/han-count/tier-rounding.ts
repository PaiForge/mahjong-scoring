import {
  MANGAN_MIN_HAN,
  hanRangeOf,
  scoreTierForHan,
  sumYakuHan,
} from "@mahjong-scoring/core";
import type { YakuDetail } from "@mahjong-scoring/core";

import type { Translate } from "../../i18n/translate";
import { hanCountOptionLabel, toHanCountAnswer } from "./han-options";

/** 翻数の内訳の合計の下に据える、区分に丸めた後の行。例: 「6〜7翻は」「跳満」 */
export interface TierRounding {
  readonly label: string;
  readonly value: string;
}

/**
 * 翻数即答の正解を区分に丸めた結論の行を組み立てる
 * 区分丸め（翻数即答）
 *
 * 翻数即答は 5翻以上を区分（満貫・跳満・倍満・三倍満・役満）で答える。正解が
 * 区分のとき、役の内訳の合計（7翻）の下に「6〜7翻は 跳満」を結論として据える。
 * 符の内訳の「切り上げ後 40符」と同じ形で、内訳の合計と答えのどちらが正解かを
 * 一目で読ませ、あわせてその区分が何翻から何翻までかを覚えさせる。合計が
 * 区分のしきい値ちょうど（5翻・13翻）でも出す — 答えは「5翻」ではなく「満貫」
 * なので、合計だけでは答えの表記と食い違って見える。
 *
 * 合計を丸めた値が正解と食い違うときは出さない（翻数と内訳は出題側で揃えている。
 * core の `han-consistency.test.ts` 参照）。食い違ったら結論は嘘になる。
 *
 * 支払いの役満倍率から打ち止め先を決める `buildYakumanCapNote`
 * （`results/yakuman-cap-note.ts`）とは別の契約。あちらは点数の支払いが
 * 役満何個分かを見るが、こちらは翻数即答の正解（区分）への丸めだけを見る。
 *
 * @param yakuDetails - 役の内訳（ドラ・裏ドラを含む）
 * @param correctHan - 正解（`toHanCountAnswer` で丸めた後）
 * @param t - `hanCountChallenge` の翻訳関数
 */
export function buildTierRounding(
  yakuDetails: readonly YakuDetail[],
  correctHan: number,
  t: Translate,
): TierRounding | undefined {
  if (correctHan < MANGAN_MIN_HAN) return undefined;
  if (toHanCountAnswer(sumYakuHan(yakuDetails)) !== correctHan) {
    return undefined;
  }
  const tier = scoreTierForHan(correctHan);
  const range = tier && hanRangeOf(tier.key);
  if (range === undefined) return undefined;

  // 辞書キーの例: tierRoundedLabel.single / .range / .atLeast
  const label =
    range.max === undefined
      ? t("tierRoundedLabel.atLeast", { min: range.min })
      : range.max === range.min
        ? t("tierRoundedLabel.single", { han: range.min })
        : t("tierRoundedLabel.range", { min: range.min, max: range.max });
  return { label, value: hanCountOptionLabel(correctHan, t) };
}
