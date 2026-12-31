import { afterEach, describe, expect, it, vi } from "vitest";
import type { IdGenerator } from "../core/id";
import { mulberry32, type RandomSource } from "../core/random";
import { digest } from "../test/digest";
import { generateJantouFuQuestion } from "./jantou-fu/generator";
import { generateMachiFuQuestion } from "./machi-fu/generator";
import { generateMentsuFuQuestion } from "./mentsu-fu/generator";
import { generateMentsuJantouFuQuestion } from "./mentsu-jantou-fu/generator";
import {
  generateTotalFuQuestion,
  generateTotalFuQuestionInRange,
} from "./total-fu/generator";
import {
  generateYakuQuestion,
  generateYakuQuestionInRange,
} from "./yaku/generator";
import { YAKU_RANGES } from "./yaku/range";
import { YAKU_HAN_RANGES } from "./yaku-han/constants";
import { generateYakuHanQuestion } from "./yaku-han/generator";
import type { YakuHanQuestion } from "./yaku-han/types";

/**
 * 符・役の練習の、四麻の出題が変わらないことの固定
 *
 * 三麻は四麻と同じ生成の経路に「省略すると今と同じ」引数を足して作る。足した
 * 引数が四麻の出題と乱数の引き方を動かしていないことを、seed を固定した出題の
 * ダイジェストで確かめる（点数計算の `score/yonma-golden.test.ts` と同じ作り）。
 * 出題が同じでも乱数を引く回数が変われば、1 本の供給源で続けて出す次の問題が
 * 変わるので、問題ごとの引いた回数も一緒に畳む。
 *
 * ダイジェストは三麻のロジックを足す前の出力から取った。落ちたときは、四麻の
 * 出題を意図して変えたのでない限り、期待値を書き換えずに原因を直す。
 */

const SEED_COUNT = 1000;

/** 1 問の出題と、作るのに乱数を引いた回数 */
interface Drawn {
  readonly question: unknown;
  readonly draws: number;
}

/** seed ごとに 1 問ずつ作り、出題と乱数を引いた回数を並べる */
function drawEach(
  generate: (rng: RandomSource, idGen: IdGenerator) => unknown,
  seedCount = SEED_COUNT,
): readonly Drawn[] {
  return Array.from({ length: seedCount }, (_, index) => {
    const source = mulberry32(index + 1);
    let draws = 0;
    let ids = 0;
    const question = generate(
      () => {
        draws++;
        return source();
      },
      () => `id-${ids++}`,
    );
    return { question: question ?? null, draws };
  });
}

/** 生成に成功した割合（失敗ばかりを比べていないことの確認） */
function successRate(drawn: readonly Drawn[]): number {
  return (
    drawn.filter(({ question }) => question !== null).length / drawn.length
  );
}

describe("四麻の出題の固定（符の練習）", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("雀頭の符", () => {
    const drawn = [false, true].flatMap((renfonpaiAs4Fu) =>
      drawEach((rng, idGen) =>
        generateJantouFuQuestion({ renfonpaiAs4Fu, rng, idGen }),
      ),
    );
    expect(digest(drawn)).toBe("456251:e6e6a6a5beadc");
  });

  it("待ちの符", () => {
    const drawn = drawEach((rng, idGen) => generateMachiFuQuestion(idGen, rng));
    expect(digest(drawn)).toBe("77651:770055eb80f47");
  });

  it("面子の符", () => {
    // 呼び出し側は乱数を渡さず、既定の `Math.random` で出題する。その経路を
    // 固定するため、`Math.random` を seed 付きの供給源に差し替える
    const drawn = drawEach((rng, idGen) => {
      vi.spyOn(Math, "random").mockImplementation(rng);
      return generateMentsuFuQuestion(idGen);
    });
    expect(digest(drawn)).toBe("116293:1d9830ab9f9cf8");
  });

  it("面子と雀頭の符", () => {
    const drawn = [false, true].flatMap((renfonpaiAs4Fu) =>
      drawEach((rng, idGen) =>
        generateMentsuJantouFuQuestion({ renfonpaiAs4Fu, rng, idGen }),
      ),
    );
    expect(successRate(drawn)).toBeGreaterThan(0.9);
    expect(digest(drawn)).toBe("2000843:3ccd9d4265747");
  });

  it("合計符（範囲なし）", () => {
    const drawn = [
      {},
      { renfonpaiAs4Fu: true },
      { excludeRenfonpai: true },
    ].flatMap((options) =>
      drawEach((rng, idGen) =>
        generateTotalFuQuestion({ ...options, rng, idGen }),
      ),
    );
    expect(successRate(drawn)).toBeGreaterThan(0.3);
    expect(digest(drawn)).toBe("800687:1e35138ff3f322");
  });

  it.each([
    ["up-to-40", "97067:ae07c323d938b"],
    ["up-to-60", "117563:642c3ed51b34a"],
    ["all", "104873:e43bb0393c92a"],
  ] as const)("合計符（%s）", (range, expected) => {
    const drawn = drawEach(
      (rng, idGen) => generateTotalFuQuestionInRange(range, { rng, idGen }),
      200,
    );
    expect(successRate(drawn)).toBe(1);
    expect(digest(drawn)).toBe(expected);
  });
});

describe("四麻の出題の固定（役の練習）", () => {
  it("役の選択（範囲なし）", () => {
    const drawn = drawEach((rng, idGen) => generateYakuQuestion(idGen, rng));
    expect(successRate(drawn)).toBeGreaterThan(0.3);
    expect(digest(drawn)).toBe("205475:207fff50fef9e");
  });

  it("役の選択（範囲つき）", () => {
    const drawn = YAKU_RANGES.flatMap((range) =>
      drawEach(
        (rng, idGen) => generateYakuQuestionInRange(range, idGen, rng),
        200,
      ),
    );
    expect(successRate(drawn)).toBe(1);
    expect(digest(drawn)).toBe("238719:151b289899f56b");
  });

  it("役の翻数（履歴を渡しながら続けて出題する）", () => {
    const drawn = YAKU_HAN_RANGES.flatMap((range) =>
      drawEach((rng) => {
        const asked: YakuHanQuestion[] = [];
        for (let i = 0; i < 60; i++) {
          asked.push(generateYakuHanQuestion(range, asked, rng));
        }
        return asked;
      }, 50),
    );
    expect(digest(drawn)).toBe("462698:135dab9fa18af0");
  });
});
