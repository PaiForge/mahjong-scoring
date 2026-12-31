import {
  SANMA_RULE_IDS,
  generateMentsuJantouFuQuestion,
  generateTotalFuQuestion,
  generateYakuQuestion,
  type SanmaRuleId,
} from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import {
  parseMentsuJantouFuResults,
  toQuestionResult as toMentsuJantouFuResult,
} from "../practice/mentsu-jantou-fu/types";
import { restoreYakuQuestion } from "../practice/yaku/answer-comparison";
import {
  parseYakuResults,
  toQuestionResult as toYakuResult,
} from "../practice/yaku/types";
import { generateOrThrow } from "../test/generate-or-throw";
import {
  parseFuQuestionResults,
  toFuQuestionResult,
} from "./fu-question-result";
import { restoreTehaiQuestion } from "./parse-question-tiles";

/**
 * 手牌を出す符・役の練習の結果が、三麻の局面を保存して復元すること
 *
 * 落とすと、結果の一覧の手牌から「三麻」が消え、面子分解が四麻のルールで
 * 評価される。値は sessionStorage（JSON）を経るので、JSON を往復させて確かめる。
 */
const throughJson = (value: unknown): unknown =>
  JSON.parse(JSON.stringify([value]));

const cases: readonly {
  readonly name: string;
  readonly roundTrip: (
    sanma: SanmaRuleId | undefined,
  ) => { readonly context: object } | undefined;
}[] = [
  {
    name: "面子と雀頭の符",
    roundTrip: (sanma) => {
      const question = generateOrThrow(() =>
        generateMentsuJantouFuQuestion({ sanma }),
      );
      const [saved] = parseMentsuJantouFuResults(
        throughJson(toMentsuJantouFuResult(question, undefined)),
      );
      return saved && restoreTehaiQuestion(saved);
    },
  },
  {
    name: "手牌の合計符",
    roundTrip: (sanma) => {
      const question = generateOrThrow(() =>
        generateTotalFuQuestion({ sanma }),
      );
      const [saved] = parseFuQuestionResults(
        throughJson(toFuQuestionResult(question, undefined)),
      );
      return saved && restoreTehaiQuestion(saved);
    },
  },
  {
    name: "役の選択",
    roundTrip: (sanma) => {
      const question = generateOrThrow(() =>
        generateYakuQuestion(undefined, undefined, sanma),
      );
      const [saved] = parseYakuResults(
        throughJson(toYakuResult(question, undefined)),
      );
      return saved && restoreYakuQuestion(saved);
    },
  },
];

describe.each(cases)("$name の結果", ({ roundTrip }) => {
  it.each(SANMA_RULE_IDS)("三麻（%s）の局面を保存して復元する", (rule) => {
    expect(roundTrip(rule)?.context).toMatchObject({
      sanma: { rule, nukiPeiCount: 0 },
    });
  });

  it("四麻の結果には三麻の局面がキーごと無い", () => {
    const restored = roundTrip(undefined);
    expect(restored).toBeDefined();
    expect(restored?.context).not.toHaveProperty("sanma");
  });
});
