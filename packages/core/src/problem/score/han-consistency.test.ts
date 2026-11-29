import { describe, expect, it } from "vitest";

import { generateValidScoreQuestion } from "./generator";
import { ALL_YAKUMAN_RULES_ENABLED } from "../../rules/settings";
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
 * （「6翻」の横に合計 7 翻の内訳が並ぶ）。乱数生成なので件数で押す。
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
 * 1 条件の検査を分ける数
 *
 * 条件ごとに {@link QUESTIONS_PER_BATCH} 手 × 16 回 = 2000 手を検査する。
 * 件数は 1 つの `it` で回していた頃と同じで、減らしていない（当時の食い違いは満貫以上の
 * 30000 手あたり 19 件なので、2000 手でも 1 回の実行での期待値は 1.3 件しかなく、
 * 削る余地は無い。後付けの翻の足し忘れのような、立直や役牌の手すべてに出る崩れ方は
 * この件数で足りる）。
 *
 * 1 つの `it` で 2000 手を回さず分けるのは、時間切れを避けるため。満貫以上は
 * 生成した手の 20 回に 1 回しか条件を通らず（1 手あたり平均 21 回、最大で 200 回弱の
 * 生成。上限の 500 回には届かない）、2000 手で約 42000 回の生成になる。単独では
 * 2 秒（1 回 50µs）だが、リポジトリ全体を並列で流すと CPU を分け合って 1 回
 * 360〜2400µs まで遅くなり、1 つの `it` に 2000 手を持たせると `testTimeout` の
 * 30 秒を超える。125 手ずつなら 1 つの `it` は約 2600 回（多くて 3100 回ほど）の
 * 生成で、最も遅かったときの速さでも 8 秒に収まる。
 *
 * シードは固定しない。実行のたびに別の手を引くことで、1 回では期待値 1.3 件の
 * 稀な食い違いも実行を重ねるうちに踏む（統計的テストの乱数を固定しない方針は
 * `mutator.config.ts` のコメント）。
 */
const BATCHES: readonly number[] = Array.from(
  { length: 16 },
  (_, index) => index + 1,
);

/** 1 つの `it` で検査する手の数 */
const QUESTIONS_PER_BATCH = 125;

describe.each(CASES)("翻数と役の内訳の整合性: %s", (_label, options) => {
  it.each(BATCHES)("役の内訳の合計が翻数と一致する（%i 回目）", () => {
    const mismatches: string[] = [];
    let checked = 0;

    for (let i = 0; i < QUESTIONS_PER_BATCH; i++) {
      const question = generateValidScoreQuestion(options, 500);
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
    expect(checked).toBe(QUESTIONS_PER_BATCH);
  });
});
