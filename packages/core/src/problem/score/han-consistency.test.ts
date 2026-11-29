import { describe, expect, it } from "vitest";

import { generateValidScoreQuestion } from "./generator";
import { ALL_YAKUMAN_RULES_ENABLED } from "../../rules/settings";
import { seededRandom } from "../../test/seeded-random";
import type { QuestionGeneratorOptions } from "./types";

/**
 * 翻数と役の内訳の整合性
 *
 * アプリは翻数を `calculateScoreForTehai` から、内訳を `detectYaku` から
 * 取り、後付けの翻（役牌の照合・立直・裏ドラ）を両方に足す。
 * `generateScoreQuestion` が内訳の合計を翻数の正典にすることで揃えている。
 * ライブラリ 0.5 までは両 API が同じ手牌で食い違うことがあり（門前の清一色・
 * 混一色・混全帯么九を含む手で 30000 手あたり 19 件）、その頃からの検査。
 *
 * 結果ページが役の内訳を出すため、ここがずれると画面上で見えてしまう
 * （「6翻」の横に合計 7 翻の内訳が並ぶ）。手を列挙できないので件数で押す。
 */
const CASES: readonly (readonly [string, QuestionGeneratorOptions])[] = [
  ["既定", {}],
  // 清一色・混一色が出るのは満貫以上。食い違いが最も出やすい条件
  ["満貫以上", { allowedRanges: ["manganPlus"], minHan: 5 }],
  ["満貫未満", { allowedRanges: ["nonMangan"] }],
  // ダブル役満（26翻の役）が内訳と翻数の両方に正しく乗ることの保証
  ["役満ルール全有効", { yakumanRules: ALL_YAKUMAN_RULES_ENABLED }],
];

/**
 * 標本を分けるシード
 *
 * 条件ごとに {@link QUESTIONS_PER_SEED} 手 × 16 シード = 2000 手を検査する。
 * 件数は乱数で回していた頃と同じで、減らしていない（当時の食い違いは満貫以上の
 * 30000 手あたり 19 件なので、2000 手でも期待値は 1.3 件しかなく、削る余地は無い。
 * 後付けの翻の足し忘れのような、立直や役牌の手すべてに出る崩れ方はこの件数で足りる）。
 *
 * 1 つの `it` で 2000 手を回さずシードで分けるのは、時間切れを避けるため。
 * 満貫以上は生成した手の 20 回に 1 回しか条件を通らず（1 手あたり平均 21 回、
 * 最大 193 回の生成。上限の 500 回には届かない）、2000 手で約 42000 回の生成になる。
 * 単独では 2 秒（1 回 50µs）だが、リポジトリ全体を並列で流すと CPU を分け合って
 * 1 回 360〜2400µs まで遅くなり、1 つの `it` に 2000 手を持たせると `testTimeout` の
 * 30 秒を超える。125 手ずつなら 1 つの `it` は多くて 3130 回の生成で、最も遅かった
 * ときの速さでも 8 秒に収まる。
 *
 * シードを固定しているので、生成の回数も検査する手も実行ごとに変わらない
 * （落ちたときは同じ手で再現する）。このシードの標本には門前の清一色・混一色・
 * 混全帯么九の手（満貫以上で 245 手）とダブル役満の手（役満ルール全有効で 5 手）が
 * 入っていることを確かめてある。生成器が乱数を引く順を変えると標本も変わる。
 */
const SEEDS: readonly number[] = Array.from(
  { length: 16 },
  (_, index) => index + 1,
);

/** 1 シードで検査する手の数 */
const QUESTIONS_PER_SEED = 125;

describe.each(CASES)("翻数と役の内訳の整合性: %s", (_label, options) => {
  it.each(SEEDS)("役の内訳の合計が翻数と一致する（シード %i）", (seed) => {
    const rng = seededRandom(seed);
    const mismatches: string[] = [];
    let checked = 0;

    for (let i = 0; i < QUESTIONS_PER_SEED; i++) {
      const question = generateValidScoreQuestion({ ...options, rng }, 500);
      if (!question) continue;
      checked++;

      const sum = question.yakuDetails.reduce(
        (total, yaku) => total + yaku.han,
        0,
      );
      if (sum !== question.answer.han) {
        mismatches.push(
          `内訳 ${sum} vs 翻数 ${question.answer.han}: ${question.yakuDetails
            .map((yaku) => `${yaku.name}${yaku.han}`)
            .join(",")}`,
        );
      }
    }

    expect(mismatches, mismatches.slice(0, 3).join(" / ")).toEqual([]);
    // 生成に失敗した手を黙って飛ばすと、何も検査しないまま通ってしまう
    expect(checked).toBe(QUESTIONS_PER_SEED);
  });
});
