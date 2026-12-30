import { describe, expect, it } from "vitest";
import {
  FuroType,
  HaiKind,
  Tacha,
  getPaymentTotal,
  type HaiKindId,
} from "@pai-forge/riichi-mahjong";
import { listTehaiHais } from "../../core/hai-count";
import { mulberry32 } from "../../core/random";
import { DORA_NAME, NUKI_DORA_NAME } from "../../core/yaku-names";
import {
  SANMA_RULE_IDS,
  SANMA_RULES,
  toSanmaRuleConfig,
  type SanmaRuleId,
  type SanmaScene,
} from "../../rules/sanma";
import { ScoreLevel } from "../../core/constants";
import { agariTehai } from "../../test/tehai";
import { buildScoreQuestion } from "./build-question";
import { generateScoreQuestion } from "./generator";
import { resolveSanmaTsumoTotals } from "./sanma-tsumo";
import type { ScoreQuestion } from "./types";
import { sumYakuHan } from "./yaku-han";

const SEED_COUNT = 3000;

/** seed を固定して三麻の出題を作る（生成に失敗した seed は除く） */
function sanmaQuestions(rule: SanmaRuleId): readonly ScoreQuestion[] {
  return Array.from({ length: SEED_COUNT }, (_, index) =>
    generateScoreQuestion({
      sanma: rule,
      includeChiitoi: true,
      rng: mulberry32(index + 1),
    }),
  ).filter((question) => question !== undefined);
}

const isManzuChunchan = (hai: HaiKindId) =>
  hai >= HaiKind.ManZu2 && hai <= HaiKind.ManZu8;

/** 盤面に見えている牌（手牌・表示牌・裏ドラ表示牌・抜いた北） */
function visibleHais(question: ScoreQuestion): readonly HaiKindId[] {
  return [
    ...listTehaiHais(question.tehai),
    ...question.doraMarkers,
    ...(question.uraDoraMarkers ?? []),
    ...Array.from(
      { length: question.sanma?.nukiPeiCount ?? 0 },
      () => HaiKind.Pei,
    ),
  ];
}

describe.each(SANMA_RULE_IDS)("三麻の出題（%s）", (rule) => {
  const questions = sanmaQuestions(rule);

  it("十分な数の問題を作れる", () => {
    expect(questions.length).toBeGreaterThan(SEED_COUNT / 4);
  });

  it("三麻の局面と、そのルールから作ったルール設定を持つ", () => {
    for (const question of questions) {
      expect(question.sanma?.rule).toBe(rule);
      expect(question.ruleConfig).toEqual(toSanmaRuleConfig(SANMA_RULES[rule]));
    }
  });

  it("二萬〜八萬が手牌にも表示牌にも出ない", () => {
    for (const question of questions) {
      expect(visibleHais(question).some(isManzuChunchan)).toBe(false);
    }
  });

  it("チーが無く、対面から鳴いていない", () => {
    for (const question of questions) {
      for (const mentsu of question.tehai.exposed) {
        expect(mentsu.furo?.type).not.toBe(FuroType.Chi);
        expect(mentsu.furo?.from).not.toBe(Tacha.Toimen);
      }
    }
  });

  it("自風が北にならない", () => {
    expect(questions.some((q) => q.jikaze === HaiKind.Pei)).toBe(false);
    // 親も子も出る
    expect(questions.some((q) => q.jikaze === HaiKind.Ton)).toBe(true);
    expect(questions.some((q) => q.jikaze === HaiKind.Sha)).toBe(true);
  });

  it("抜いた北を含めても同じ牌が 4 枚を超えない", () => {
    for (const question of questions) {
      const counts = new Map<HaiKindId, number>();
      for (const hai of visibleHais(question)) {
        counts.set(hai, (counts.get(hai) ?? 0) + 1);
      }
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(4);
    }
  });

  it("役の内訳の合計が翻数と一致する", () => {
    for (const question of questions) {
      expect(sumYakuHan(question.yakuDetails)).toBe(question.answer.han);
    }
  });

  it("抜きドラの行が抜いた北の枚数と一致する（役満の手と 0 枚では出さない）", () => {
    for (const question of questions) {
      const rows = question.yakuDetails.filter(
        (yaku) => yaku.name === NUKI_DORA_NAME,
      );
      const count = question.sanma?.nukiPeiCount ?? 0;
      const isYakuman = question.answer.yakumanMultiplier >= 1;
      if (count === 0 || isYakuman) {
        expect(rows).toEqual([]);
      } else {
        expect(rows).toEqual([{ name: NUKI_DORA_NAME, han: count }]);
      }
    }
    // 0〜4 枚のどれも出題される
    const counts = new Set(questions.map((q) => q.sanma?.nukiPeiCount));
    expect([...counts].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("ツモは 2 人払い（子は親と子 1 人、親は子 2 人）で、満貫の合計がツモ損の額になる", () => {
    const tsumo = questions.filter((q) => q.isTsumo);
    expect(tsumo.length).toBeGreaterThan(0);
    for (const { answer } of tsumo) {
      const { payment } = answer;
      if (payment.type === "koTsumo") {
        expect(payment.koPayerCount).toBe(1);
        expect(getPaymentTotal(payment)).toBe(
          payment.amount[0] + payment.amount[1],
        );
        if (answer.scoreLevel === ScoreLevel.Mangan) {
          expect(getPaymentTotal(payment)).toBe(6000);
        }
      } else if (payment.type === "oyaTsumo") {
        expect(payment.koPayerCount).toBe(2);
        expect(getPaymentTotal(payment)).toBe(payment.amount * 2);
        if (answer.scoreLevel === ScoreLevel.Mangan) {
          expect(getPaymentTotal(payment)).toBe(8000);
        }
      } else {
        throw new Error("ツモの問題がロンの支払いを持っている");
      }
    }
  });

  it("ロンの支払いは四麻と同じ形（支払う人数のキーを持たない）", () => {
    for (const { answer } of questions.filter((q) => !q.isTsumo)) {
      expect(answer.payment.type).toBe("ron");
      expect(JSON.stringify(answer.payment)).not.toContain("koPayerCount");
    }
  });
});

describe("三麻の採点", () => {
  // 筒子の一気通貫 + 索子の順子 + 白の雀頭。北も一萬・九萬も持たない門前の手
  const tehai = agariTehai("123456789p234s55z");
  const sanma = (nukiPeiCount: SanmaScene["nukiPeiCount"]): SanmaScene => ({
    rule: "tenhou",
    nukiPeiCount,
  });
  const base = {
    tehai,
    agariHai: HaiKind.PinZu9,
    isTsumo: false,
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    ruleConfig: toSanmaRuleConfig(SANMA_RULES.tenhou),
  } as const;
  const hanOf = (question: ScoreQuestion, name: string) =>
    question.yakuDetails.find((yaku) => yaku.name === name)?.han;

  it("抜いた北 1 枚につき 1 翻が乗り、内訳に抜きドラの行が出る", () => {
    const without = buildScoreQuestion({
      ...base,
      doraMarkers: [HaiKind.Haku],
      sanma: sanma(0),
    })._unsafeUnwrap();
    const withTwo = buildScoreQuestion({
      ...base,
      doraMarkers: [HaiKind.Haku],
      sanma: sanma(2),
    })._unsafeUnwrap();

    expect(hanOf(without, NUKI_DORA_NAME)).toBeUndefined();
    expect(hanOf(withTwo, NUKI_DORA_NAME)).toBe(2);
    expect(withTwo.answer.han).toBe(without.answer.han + 2);
    expect(sumYakuHan(withTwo.yakuDetails)).toBe(withTwo.answer.han);
  });

  it("表示牌が西なら、抜いた北にもドラが乗る（ドラの行に入る）", () => {
    const question = buildScoreQuestion({
      ...base,
      doraMarkers: [HaiKind.Sha],
      sanma: sanma(2),
    })._unsafeUnwrap();

    // 手牌に北は無いので、ドラの 2 翻はすべて抜いた北の分
    expect(hanOf(question, DORA_NAME)).toBe(2);
    expect(hanOf(question, NUKI_DORA_NAME)).toBe(2);
    expect(sumYakuHan(question.yakuDetails)).toBe(question.answer.han);
  });

  it("裏ドラ表示牌が西でも、抜いた北に裏ドラが乗る", () => {
    const question = buildScoreQuestion({
      ...base,
      doraMarkers: [HaiKind.Haku],
      riichi: { uraDoraMarkers: [HaiKind.Sha] },
      sanma: sanma(3),
    })._unsafeUnwrap();

    expect(hanOf(question, "裏ドラ")).toBe(3);
    expect(sumYakuHan(question.yakuDetails)).toBe(question.answer.han);
  });

  it("表示牌が一萬ならドラは九萬（二萬ではない）", () => {
    // 九萬の暗刻を持つ手（役は門前清自摸和）。表示牌が一萬なら 3 翻ぶんのドラが乗る
    const question = buildScoreQuestion({
      ...base,
      tehai: agariTehai("999m123456p234s55z"),
      agariHai: HaiKind.PinZu6,
      isTsumo: true,
      doraMarkers: [HaiKind.ManZu1],
      sanma: sanma(0),
    })._unsafeUnwrap();

    expect(hanOf(question, DORA_NAME)).toBe(3);
  });

  it("三麻の局面を渡さなければ、問題に三麻のキーが残らない", () => {
    const question = buildScoreQuestion({
      ...base,
      ruleConfig: {},
      doraMarkers: [HaiKind.Haku],
    })._unsafeUnwrap();

    expect("sanma" in question).toBe(false);
  });

  it("子の満貫ツモは 2000 / 4000 の 2 人払いで合計 6000、親は 4000 オールで合計 8000", () => {
    // 一気通貫 + 門前清自摸和 + 抜きドラ 2 = 5 翻
    const ko = buildScoreQuestion({
      ...base,
      isTsumo: true,
      doraMarkers: [HaiKind.Haku],
      sanma: sanma(2),
    })._unsafeUnwrap();
    const oya = buildScoreQuestion({
      ...base,
      isTsumo: true,
      jikaze: HaiKind.Ton,
      doraMarkers: [HaiKind.Haku],
      sanma: sanma(2),
    })._unsafeUnwrap();

    expect(ko.answer.scoreLevel).toBe(ScoreLevel.Mangan);
    expect(ko.answer.payment).toMatchObject({
      type: "koTsumo",
      amount: [2000, 4000],
    });
    expect(getPaymentTotal(ko.answer.payment)).toBe(6000);
    expect(oya.answer.payment).toMatchObject({
      type: "oyaTsumo",
      amount: 4000,
    });
    expect(getPaymentTotal(oya.answer.payment)).toBe(8000);
  });
});

describe("三麻のツモの合計", () => {
  const base = {
    tehai: agariTehai("123456789p234s55z"),
    agariHai: HaiKind.PinZu9,
    bakaze: HaiKind.Ton,
    doraMarkers: [HaiKind.Haku],
    ruleConfig: toSanmaRuleConfig(SANMA_RULES.tenhou),
    sanma: { rule: "tenhou", nukiPeiCount: 2 },
  } as const;

  it("子の満貫ツモは合計 6000 で、四麻の 8000 より 2000 少ない", () => {
    const question = buildScoreQuestion({
      ...base,
      isTsumo: true,
      jikaze: HaiKind.Nan,
    })._unsafeUnwrap();
    expect(resolveSanmaTsumoTotals(question)).toEqual({
      total: 6000,
      yonmaTotal: 8000,
    });
  });

  it("親の満貫ツモは合計 8000 で、四麻の 12000 より 4000 少ない", () => {
    const question = buildScoreQuestion({
      ...base,
      isTsumo: true,
      jikaze: HaiKind.Ton,
    })._unsafeUnwrap();
    expect(resolveSanmaTsumoTotals(question)).toEqual({
      total: 8000,
      yonmaTotal: 12000,
    });
  });

  it("ロンの問題と四麻の問題は対象外", () => {
    const ron = buildScoreQuestion({
      ...base,
      isTsumo: false,
      jikaze: HaiKind.Nan,
    })._unsafeUnwrap();
    const yonma = buildScoreQuestion({
      ...base,
      ruleConfig: {},
      sanma: undefined,
      isTsumo: true,
      jikaze: HaiKind.Nan,
    })._unsafeUnwrap();
    expect(resolveSanmaTsumoTotals(ron)).toBeUndefined();
    expect(resolveSanmaTsumoTotals(yonma)).toBeUndefined();
  });
});
