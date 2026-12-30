import { describe, it, expect } from "vitest";
import {
  FuroType,
  HaiKind,
  MentsuType,
  Tacha,
  calculateScore,
  getPaymentTotal,
  type HaiKindId,
} from "@pai-forge/riichi-mahjong";
import { FU_VALUES } from "../score/constants";
import {
  HIGH_SCORES,
  calculateBasePoints,
  calculateKoScore,
  ceilTo100,
  calculateOyaScore,
  getTsumoTotal,
  isInvalidCell,
  calculateStandaloneMentsuFu,
  isOpenMentsuAt,
  isOpenMentsuForFu,
} from "./score-table-math";

describe("calculateKoScore", () => {
  it("1翻30符の子ロンは1000点", () => {
    const result = calculateKoScore(1, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 1000,
      tsumo: { type: "koTsumo", fromKo: 300, fromOya: 500 },
    });
  });

  it("1翻40符の子ロンは1300点", () => {
    const result = calculateKoScore(1, 40);
    expect(result).toEqual({
      isMangan: false,
      ron: 1300,
      tsumo: { type: "koTsumo", fromKo: 400, fromOya: 700 },
    });
  });

  it("2翻30符の子ロンは2000点", () => {
    const result = calculateKoScore(2, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 2000,
      tsumo: { type: "koTsumo", fromKo: 500, fromOya: 1000 },
    });
  });

  it("3翻30符の子ロンは3900点", () => {
    const result = calculateKoScore(3, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 3900,
      tsumo: { type: "koTsumo", fromKo: 1000, fromOya: 2000 },
    });
  });

  it("3翻40符の子ロンは5200点", () => {
    const result = calculateKoScore(3, 40);
    expect(result).toEqual({
      isMangan: false,
      ron: 5200,
      tsumo: { type: "koTsumo", fromKo: 1300, fromOya: 2600 },
    });
  });

  it("4翻30符の子は満貫(base=1920 < 2000)", () => {
    const result = calculateKoScore(4, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 7700,
      tsumo: { type: "koTsumo", fromKo: 2000, fromOya: 3900 },
    });
  });

  it("3翻70符の子は満貫(base=2240 >= 2000)", () => {
    const result = calculateKoScore(3, 70);
    expect(result).toEqual({
      isMangan: true,
      ron: 8000,
      tsumo: { type: "koTsumo", fromKo: 2000, fromOya: 4000 },
    });
  });

  it("4翻40符の子は満貫(base=2560 >= 2000)", () => {
    const result = calculateKoScore(4, 40);
    expect(result).toEqual({
      isMangan: true,
      ron: 8000,
      tsumo: { type: "koTsumo", fromKo: 2000, fromOya: 4000 },
    });
  });

  it("2翻25符の子ロンは1600点（七対子ロン）", () => {
    const result = calculateKoScore(2, 25);
    expect(result).toEqual({
      isMangan: false,
      ron: 1600,
      tsumo: { type: "koTsumo", fromKo: 400, fromOya: 800 },
    });
  });

  it("100点単位の切り上げが正しい", () => {
    // 1翻30符: base = 30 * 2^3 = 240
    // ron = 240 * 4 = 960 -> ceil(960/100)*100 = 1000
    const result = calculateKoScore(1, 30);
    expect(result.ron).toBe(1000);
  });
});

describe("calculateOyaScore", () => {
  it("1翻30符の親ロンは1500点", () => {
    const result = calculateOyaScore(1, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 1500,
      tsumo: { type: "oyaTsumo", all: 500 },
    });
  });

  it("1翻40符の親ロンは2000点", () => {
    const result = calculateOyaScore(1, 40);
    expect(result).toEqual({
      isMangan: false,
      ron: 2000,
      tsumo: { type: "oyaTsumo", all: 700 },
    });
  });

  it("2翻30符の親ロンは2900点", () => {
    // base = 30 * 2^4 = 480, ron = 480*6 = 2880 -> 2900
    const result = calculateOyaScore(2, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 2900,
      tsumo: { type: "oyaTsumo", all: 1000 },
    });
  });

  it("3翻30符の親ロンは5800点", () => {
    const result = calculateOyaScore(3, 30);
    expect(result).toEqual({
      isMangan: false,
      ron: 5800,
      tsumo: { type: "oyaTsumo", all: 2000 },
    });
  });

  it("3翻40符の親ロンは7700点", () => {
    // base = 40 * 2^5 = 1280, ron = 1280*6 = 7680 -> 7700
    const result = calculateOyaScore(3, 40);
    expect(result).toEqual({
      isMangan: false,
      ron: 7700,
      tsumo: { type: "oyaTsumo", all: 2600 },
    });
  });

  it("4翻40符の親は満貫(base=2560 >= 2000)", () => {
    const result = calculateOyaScore(4, 40);
    expect(result).toEqual({
      isMangan: true,
      ron: 12000,
      tsumo: { type: "oyaTsumo", all: 4000 },
    });
  });

  it("3翻70符の親は満貫", () => {
    const result = calculateOyaScore(3, 70);
    expect(result).toEqual({
      isMangan: true,
      ron: 12000,
      tsumo: { type: "oyaTsumo", all: 4000 },
    });
  });

  it("2翻25符の親ロンは2400点", () => {
    // base = 25 * 2^4 = 400, ron = 400*6 = 2400
    const result = calculateOyaScore(2, 25);
    expect(result).toEqual({
      isMangan: false,
      ron: 2400,
      tsumo: { type: "oyaTsumo", all: 800 },
    });
  });
});

describe("getTsumoTotal", () => {
  it("子ツモは子 2 人分と親の支払いの合計で、ロンと等しい", () => {
    for (const row of HIGH_SCORES) {
      expect(getTsumoTotal(row.tsumoKo)).toBe(row.ronKo);
    }
  });

  it("親ツモは子全員が払うオールの 3 人分で、ロンと等しい", () => {
    for (const row of HIGH_SCORES) {
      expect(getTsumoTotal(row.tsumoOya)).toBe(row.ronOya);
    }
  });
});

describe("getTsumoTotal（三麻）", () => {
  it("満貫は子ツモ 6000・親ツモ 8000 で、四麻より北家の分だけ少ない", () => {
    const mangan = HIGH_SCORES[0];
    expect(getTsumoTotal(mangan.tsumoKo, "sanma")).toBe(6000);
    expect(getTsumoTotal(mangan.tsumoOya, "sanma")).toBe(8000);
  });

  // 表は 1 人ぶんの数字を四麻と共有し、合計だけをここで出す。ライブラリの
  // ツモ損の計算と食い違えば、表の数字が出題の正解とずれる
  it("どの符・翻でも、ライブラリのツモ損の支払いと 1 人ぶん・合計が一致する", () => {
    const ruleConfig = { tsumoPayment: "sanmaTsumoZon" } as const;
    for (const fu of FU_VALUES) {
      for (const han of [1, 2, 3, 4, 5, 6, 8, 11, 13]) {
        const ko = calculateScore(han, fu, {
          isOya: false,
          isTsumo: true,
          ruleConfig,
        });
        const oya = calculateScore(han, fu, {
          isOya: true,
          isTsumo: true,
          ruleConfig,
        });
        const table = {
          ko: calculateKoScore(han, fu).tsumo,
          oya: calculateOyaScore(han, fu).tsumo,
        };
        expect(ko.payment).toMatchObject({
          type: "koTsumo",
          amount: [table.ko.fromKo, table.ko.fromOya],
        });
        expect(oya.payment).toMatchObject({
          type: "oyaTsumo",
          amount: table.oya.all,
        });
        expect(getTsumoTotal(table.ko, "sanma")).toBe(
          getPaymentTotal(ko.payment),
        );
        expect(getTsumoTotal(table.oya, "sanma")).toBe(
          getPaymentTotal(oya.payment),
        );
      }
    }
  });
});

describe("calculateBasePoints", () => {
  it("基本点は 符 × 2^(2 + 翻)", () => {
    // 30符1翻 = 240、30符4翻 = 1920（満貫の基本点 2000 の直前）
    expect(calculateBasePoints(1, 30)).toBe(240);
    expect(calculateBasePoints(4, 30)).toBe(1920);
  });

  it("基本点の 4 倍を 100 点に切り上げると子のロンの点数になる", () => {
    expect(ceilTo100(calculateBasePoints(1, 30) * 4)).toBe(
      calculateKoScore(1, 30).ron,
    );
    expect(ceilTo100(calculateBasePoints(3, 40) * 4)).toBe(
      calculateKoScore(3, 40).ron,
    );
  });
});

describe("ceilTo100", () => {
  it("100 点未満の端数を切り上げる", () => {
    expect(ceilTo100(960)).toBe(1000);
    expect(ceilTo100(1001)).toBe(1100);
  });

  it("100 の倍数はそのまま", () => {
    expect(ceilTo100(1000)).toBe(1000);
  });
});

describe("isInvalidCell", () => {
  it("1翻20符は常に無効", () => {
    expect(isInvalidCell(1, 20, "ron")).toBe(true);
    expect(isInvalidCell(1, 20, "tsumo")).toBe(true);
  });

  it("ロンで20符は無効（平和ツモ専用）", () => {
    expect(isInvalidCell(2, 20, "ron")).toBe(true);
    expect(isInvalidCell(3, 20, "ron")).toBe(true);
  });

  it("ツモで20符は翻が2以上なら有効", () => {
    expect(isInvalidCell(2, 20, "tsumo")).toBe(false);
    expect(isInvalidCell(3, 20, "tsumo")).toBe(false);
  });

  it("1翻25符は無効（七対子は最低2翻）", () => {
    expect(isInvalidCell(1, 25, "ron")).toBe(true);
    expect(isInvalidCell(1, 25, "tsumo")).toBe(true);
  });

  it("ツモ2翻25符は無効（七対子ツモは符計算不要）", () => {
    expect(isInvalidCell(2, 25, "tsumo")).toBe(true);
  });

  it("ロン2翻25符は有効", () => {
    expect(isInvalidCell(2, 25, "ron")).toBe(false);
  });

  it("ツモでも3翻以上の25符は有効（七対子ツモで符を数える）", () => {
    expect(isInvalidCell(3, 25, "tsumo")).toBe(false);
    expect(isInvalidCell(4, 25, "tsumo")).toBe(false);
  });

  it("通常の組み合わせは有効", () => {
    expect(isInvalidCell(1, 30, "ron")).toBe(false);
    expect(isInvalidCell(2, 30, "tsumo")).toBe(false);
    expect(isInvalidCell(3, 40, "ron")).toBe(false);
    expect(isInvalidCell(4, 30, "tsumo")).toBe(false);
  });
});

describe("切り上げ満貫オプション", () => {
  it("4翻30符の子は満貫に切り上げる", () => {
    const result = calculateKoScore(4, 30, { kiriageMangan: true });
    expect(result).toEqual({
      isMangan: true,
      ron: 8000,
      tsumo: { type: "koTsumo", fromKo: 2000, fromOya: 4000 },
    });
  });

  it("3翻60符の子は満貫に切り上げる", () => {
    const result = calculateKoScore(3, 60, { kiriageMangan: true });
    expect(result).toEqual({
      isMangan: true,
      ron: 8000,
      tsumo: { type: "koTsumo", fromKo: 2000, fromOya: 4000 },
    });
  });

  it("4翻30符の親は満貫に切り上げる", () => {
    const result = calculateOyaScore(4, 30, { kiriageMangan: true });
    expect(result).toEqual({
      isMangan: true,
      ron: 12000,
      tsumo: { type: "oyaTsumo", all: 4000 },
    });
  });

  it("3翻60符の親は満貫に切り上げる", () => {
    const result = calculateOyaScore(3, 60, { kiriageMangan: true });
    expect(result).toEqual({
      isMangan: true,
      ron: 12000,
      tsumo: { type: "oyaTsumo", all: 4000 },
    });
  });

  it("基本符が1920未満（3翻30符）は切り上げの対象外", () => {
    const result = calculateKoScore(3, 30, { kiriageMangan: true });
    expect(result.isMangan).toBe(false);
    expect(result.ron).toBe(3900);
  });

  it("オプション無効時は従来どおり切り上げない", () => {
    expect(calculateKoScore(4, 30, { kiriageMangan: false }).ron).toBe(7700);
    expect(calculateOyaScore(3, 60).ron).toBe(11600);
  });
});

describe("calculateStandaloneMentsuFu", () => {
  const pon = (hai: HaiKindId) =>
    ({ type: FuroType.Pon, from: Tacha.Toimen, nakiHai: hai }) as const;
  const kan = (hai: HaiKindId) =>
    ({ type: FuroType.Daiminkan, from: Tacha.Toimen, nakiHai: hai }) as const;

  it("順子は鳴いていても 0 符", () => {
    expect(
      calculateStandaloneMentsuFu({
        type: MentsuType.Shuntsu,
        hais: [HaiKind.ManZu2, HaiKind.ManZu3, HaiKind.ManZu4],
        furo: {
          type: FuroType.Chi,
          from: Tacha.Kamicha,
          nakiHai: HaiKind.ManZu2,
        },
      }),
    ).toBe(0);
  });

  it("副露していれば明、していなければ暗として数え、么九牌で倍になる", () => {
    const koutsu = (hai: HaiKindId, open: boolean) =>
      calculateStandaloneMentsuFu({
        type: MentsuType.Koutsu,
        hais: [hai, hai, hai],
        ...(open ? { furo: pon(hai) } : {}),
      });
    expect(koutsu(HaiKind.ManZu5, true)).toBe(2);
    expect(koutsu(HaiKind.ManZu5, false)).toBe(4);
    expect(koutsu(HaiKind.Haku, true)).toBe(4);
    expect(koutsu(HaiKind.ManZu1, false)).toBe(8);
  });

  it("槓子は刻子の 4 倍", () => {
    const hai = HaiKind.PinZu9;
    expect(
      calculateStandaloneMentsuFu({
        type: MentsuType.Kantsu,
        hais: [hai, hai, hai, hai],
        furo: kan(hai),
      }),
    ).toBe(16);
    expect(
      calculateStandaloneMentsuFu({
        type: MentsuType.Kantsu,
        hais: [hai, hai, hai, hai],
      }),
    ).toBe(32);
  });
});

describe("isOpenMentsuForFu", () => {
  const koutsu5m = {
    type: MentsuType.Koutsu,
    hais: [HaiKind.ManZu5, HaiKind.ManZu5, HaiKind.ManZu5],
  } as const;

  it("副露した面子は和了状況によらず明", () => {
    const pon = {
      ...koutsu5m,
      furo: {
        type: FuroType.Pon,
        from: Tacha.Kamicha,
        nakiHai: HaiKind.ManZu5,
      },
    };
    expect(
      isOpenMentsuForFu(pon, { completedByAgari: false, isTsumo: true }),
    ).toBe(true);
  });

  it("ロンで和了牌が完成させた刻子は明、完成させていない刻子は暗", () => {
    expect(
      isOpenMentsuForFu(koutsu5m, { completedByAgari: true, isTsumo: false }),
    ).toBe(true);
    expect(
      isOpenMentsuForFu(koutsu5m, { completedByAgari: false, isTsumo: false }),
    ).toBe(false);
  });

  it("ツモなら和了牌が完成させた刻子も暗", () => {
    expect(
      isOpenMentsuForFu(koutsu5m, { completedByAgari: true, isTsumo: true }),
    ).toBe(false);
  });

  it("順子は和了牌で完成させても明にならない", () => {
    const shuntsu = {
      type: MentsuType.Shuntsu,
      hais: [HaiKind.ManZu2, HaiKind.ManZu3, HaiKind.ManZu4],
    } as const;
    expect(
      isOpenMentsuForFu(shuntsu, { completedByAgari: true, isTsumo: false }),
    ).toBe(false);
  });
});

describe("isOpenMentsuAt", () => {
  // 222m 234m 456p 678s + 33s。2m のロンで 222m と 234m のどちらを完成させたかは
  // 和了形の置き場所（agari）が持つ
  const fourMentsu = [
    {
      type: MentsuType.Koutsu,
      hais: [HaiKind.ManZu2, HaiKind.ManZu2, HaiKind.ManZu2],
    },
    {
      type: MentsuType.Shuntsu,
      hais: [HaiKind.ManZu2, HaiKind.ManZu3, HaiKind.ManZu4],
    },
    {
      type: MentsuType.Shuntsu,
      hais: [HaiKind.PinZu4, HaiKind.PinZu5, HaiKind.PinZu6],
    },
    {
      type: MentsuType.Shuntsu,
      hais: [HaiKind.SouZu6, HaiKind.SouZu7, HaiKind.SouZu8],
    },
  ] as const;
  const jantou = {
    type: MentsuType.Toitsu,
    hais: [HaiKind.SouZu3, HaiKind.SouZu3],
  } as const;

  it("和了牌を順子に入れた解釈では、同じ牌の刻子は暗刻のまま", () => {
    const structure = {
      type: "Mentsu",
      fourMentsu,
      jantou,
      agari: { kind: "Mentsu", index: 1, hai: HaiKind.ManZu2 },
    } as const;
    expect(isOpenMentsuAt(structure, 0, false)).toBe(false);
  });

  it("和了牌を刻子に入れた解釈では、ロンならその刻子が明刻", () => {
    const structure = {
      type: "Mentsu",
      fourMentsu,
      jantou,
      agari: { kind: "Mentsu", index: 0, hai: HaiKind.ManZu2 },
    } as const;
    expect(isOpenMentsuAt(structure, 0, false)).toBe(true);
    expect(isOpenMentsuAt(structure, 0, true)).toBe(false);
  });
});
