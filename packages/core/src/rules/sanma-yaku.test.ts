import { describe, expect, it } from "vitest";
import { HaiKind, detectYaku, type Kazehai } from "@pai-forge/riichi-mahjong";
import { listTehaiHais } from "../core/hai-count";
import { YAKU_OPTIONS } from "../core/yaku-names";
import { YAKU_DEFAULT_ORDER } from "../problem/yaku/constants";
import { toYakuAnswerNames } from "../problem/yaku/generator";
import { expectSanmaFuro, expectSanmaHais } from "../test/sanma";
import { agariTehai } from "../test/tehai";
import { SANMA_RULE_IDS, SANMA_RULES, toSanmaRuleConfig } from "./sanma";
import { filterYakuForTable, sanmaUnattainableYaku } from "./sanma-yaku";

const UNATTAINABLE = ["三色同順", "役牌 北"];

/** 役の成立例（既定は東場の南家のロン） */
interface YakuExample {
  readonly mpsz: string;
  readonly agariHai: (typeof HaiKind)[keyof typeof HaiKind];
  readonly isTsumo?: boolean;
  readonly isRiichi?: boolean;
  readonly bakaze?: Kazehai;
  readonly jikaze?: Kazehai;
}

/**
 * 三麻の牌・風・鳴きだけで作った、役ごとの和了形
 *
 * 三麻の選択肢に残す役がどれも実際に成立することの根拠。
 */
const EXAMPLES: Readonly<Record<string, YakuExample>> = {
  立直: {
    mpsz: "123p567p345s99s999m",
    agariHai: HaiKind.PinZu1,
    isRiichi: true,
  },
  門前清自摸和: {
    mpsz: "123p567p345s99s999m",
    agariHai: HaiKind.PinZu1,
    isTsumo: true,
  },
  断么九: { mpsz: "234p567p345s678s22s", agariHai: HaiKind.PinZu2 },
  平和: { mpsz: "123p567p345s678s99m", agariHai: HaiKind.PinZu5 },
  一盃口: { mpsz: "223344p567s999m11m", agariHai: HaiKind.PinZu4 },
  "役牌 東": { mpsz: "123p567p345s99s111z", agariHai: HaiKind.PinZu1 },
  "役牌 南": { mpsz: "123p567p345s99s222z", agariHai: HaiKind.PinZu1 },
  "役牌 西": {
    mpsz: "123p567p345s99s333z",
    agariHai: HaiKind.PinZu1,
    jikaze: HaiKind.Sha,
  },
  "役牌 白": { mpsz: "123p567p345s99s555z", agariHai: HaiKind.PinZu1 },
  "役牌 發": { mpsz: "123p567p345s99s666z", agariHai: HaiKind.PinZu1 },
  "役牌 中": { mpsz: "123p567p345s99s777z", agariHai: HaiKind.PinZu1 },
  一気通貫: { mpsz: "123456789p345s99m", agariHai: HaiKind.PinZu1 },
  混全帯么九: { mpsz: "111m123p789p123s44z", agariHai: HaiKind.PinZu1 },
  七対子: { mpsz: "1199m2255p3388s44z", agariHai: HaiKind.PinZu2 },
  対々和: { mpsz: "111m22p[33-3p][444+s][999+m]", agariHai: HaiKind.ManZu1 },
  三暗刻: { mpsz: "111m333p555s678s22p", agariHai: HaiKind.PinZu2 },
  三色同刻: { mpsz: "999m999p999s123s22p", agariHai: HaiKind.PinZu2 },
  三槓子: {
    mpsz: "789p22s(1111m)(3333p)(4444z)",
    agariHai: HaiKind.PinZu7,
  },
  小三元: { mpsz: "123p999m555z666z77z", agariHai: HaiKind.PinZu1 },
  混老頭: { mpsz: "1199m1199p1199s44z", agariHai: HaiKind.PinZu1 },
  混一色: { mpsz: "123p456p99p222p444z", agariHai: HaiKind.PinZu4 },
  純全帯么九: { mpsz: "111m123p789p123s99s", agariHai: HaiKind.PinZu1 },
  二盃口: { mpsz: "223344p667788s99m", agariHai: HaiKind.PinZu2 },
  清一色: { mpsz: "123p345p567p99p222p", agariHai: HaiKind.PinZu5 },
  国士無双: { mpsz: "19m19p19s12345677z", agariHai: HaiKind.ManZu1 },
  四暗刻: {
    mpsz: "111m333p555s777s22p",
    agariHai: HaiKind.ManZu1,
    isTsumo: true,
  },
  大三元: { mpsz: "123p99m555z666z777z", agariHai: HaiKind.PinZu1 },
  字一色: { mpsz: "11223344556677z", agariHai: HaiKind.Ton },
  小四喜: { mpsz: "123p111z222z333z44z", agariHai: HaiKind.PinZu1 },
  大四喜: { mpsz: "99m111z222z333z444z", agariHai: HaiKind.ManZu9 },
  清老頭: { mpsz: "111m999m111p999p11s", agariHai: HaiKind.SouZu1 },
  緑一色: { mpsz: "223344s666s888s66z", agariHai: HaiKind.SouZu2 },
  九蓮宝燈: { mpsz: "11123455678999p", agariHai: HaiKind.PinZu5 },
  四槓子: {
    mpsz: "22p(1111m)(3333p)(4444z)(5555s)",
    agariHai: HaiKind.PinZu2,
  },
};

describe.each(SANMA_RULE_IDS)("三麻の役（%s）", (rule) => {
  it("選択肢から三色同順と役牌 北だけを、並びを変えずに除く", () => {
    for (const names of [YAKU_OPTIONS, YAKU_DEFAULT_ORDER]) {
      expect(filterYakuForTable(names, rule)).toEqual(
        names.filter((name) => !UNATTAINABLE.includes(name)),
      );
      expect(filterYakuForTable(names, rule)).toHaveLength(names.length - 2);
    }
  });

  it("残した役のすべてに成立例がある", () => {
    expect(Object.keys(EXAMPLES).sort()).toEqual(
      [...filterYakuForTable(YAKU_OPTIONS, rule)].sort(),
    );
  });

  it.each(Object.entries(EXAMPLES))(
    "%s は三麻の牌・風・鳴きだけで成立する",
    (name, example) => {
      const tehai = agariTehai(example.mpsz);
      expectSanmaHais(listTehaiHais(tehai));
      expectSanmaFuro(tehai.exposed);
      const kaze = {
        bakaze: example.bakaze ?? HaiKind.Ton,
        jikaze: example.jikaze ?? HaiKind.Nan,
      };
      const yakuResult = detectYaku(tehai, {
        ...kaze,
        agariHai: example.agariHai,
        isTsumo: example.isTsumo ?? false,
        ruleConfig: toSanmaRuleConfig(SANMA_RULES[rule]),
      });
      expect(
        toYakuAnswerNames(yakuResult, {
          ...kaze,
          isRiichi: example.isRiichi ?? false,
        }),
      ).toContain(name);
    },
  );

  it("一気通貫は残りの 1 面子をポンすると 1 翻で成立する", () => {
    const yakuResult = detectYaku(agariTehai("123456789p99m[33-3s]"), {
      agariHai: HaiKind.PinZu1,
      bakaze: HaiKind.Ton,
      jikaze: HaiKind.Nan,
      ruleConfig: toSanmaRuleConfig(SANMA_RULES[rule]),
    });
    expect(yakuResult).toEqual([["Ikkitsuukan", 1]]);
  });
});

describe("filterYakuForTable", () => {
  it("四麻では渡した並びをそのまま返す", () => {
    expect(filterYakuForTable(YAKU_DEFAULT_ORDER)).toBe(YAKU_DEFAULT_ORDER);
  });
});

describe("sanmaUnattainableYaku", () => {
  it("二萬〜八萬を使わないルールでは三色同順も成立しない", () => {
    expect(sanmaUnattainableYaku({ manzu: "routou" })).toEqual(UNATTAINABLE);
  });

  it("萬子をすべて使うルールでは役牌 北だけが成立しない", () => {
    expect(sanmaUnattainableYaku({ manzu: "all" })).toEqual(["役牌 北"]);
  });
});
