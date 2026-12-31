import { describe, expect, it } from "vitest";
import {
  HaiKind,
  getPaymentTotal,
  validateTehai13,
} from "@pai-forge/riichi-mahjong";
import { mulberry32 } from "../core/random";
import { agariTehai } from "../test/tehai";
import { parseTehai, parseHais } from "../problem/score/mpsz-serializer";
import {
  buildScoreQuestion,
  type ScoreQuestionBuildInput,
} from "../problem/score/build-question";
import {
  buildTenpaiScoreQuestion,
  generateValidTenpaiScoreQuestion,
} from "../problem/tenpai-score/generator";
import {
  detectAgariTehaiPatterns,
  detectTenpaiTehaiPatterns,
  matchesAgariTehaiPattern,
  TEHAI_PATTERNS,
} from "./registry";
import { resolveMentsuBreakdowns } from "../score/mentsu-structure";
import { TEHAI_PATTERN_KEYS, type TehaiPatternKey } from "./types";

const SCENE = {
  jikaze: HaiKind.Nan,
  bakaze: HaiKind.Ton,
  doraMarkers: [],
  ruleConfig: {},
} as const;

function agari(
  mpsz: string,
  hai: string,
  options: Partial<ScoreQuestionBuildInput> = {},
) {
  return buildScoreQuestion({
    ...SCENE,
    tehai: agariTehai(mpsz),
    agariHai: parseHais(hai)[0],
    isTsumo: false,
    ...options,
  })._unsafeUnwrap();
}

function tenpai(mpsz: string) {
  const tehai = parseTehai(mpsz);
  if (!tehai) throw new Error(mpsz);
  return buildTenpaiScoreQuestion({
    ...SCENE,
    tehai: validateTehai13(tehai)._unsafeUnwrap(),
  })._unsafeUnwrap();
}

function findAgari(
  key: TehaiPatternKey,
  mpsz: string,
  hai: string,
  options: Partial<ScoreQuestionBuildInput> = {},
) {
  return detectAgariTehaiPatterns(agari(mpsz, hai, options)).find(
    (hit) => hit.key === key,
  );
}

function findTenpai(key: TehaiPatternKey, mpsz: string) {
  return detectTenpaiTehaiPatterns(tenpai(mpsz)).find((hit) => hit.key === key);
}

describe("手牌パターンの契約", () => {
  it("すべてのキーが一度ずつ登録され、判定する対象を持つ", () => {
    expect(TEHAI_PATTERNS.map(({ key }) => key)).toEqual(TEHAI_PATTERN_KEYS);
    expect(new Set(TEHAI_PATTERN_KEYS).size).toBe(11);
    expect(
      TEHAI_PATTERNS.every((entry) => entry.detectAgari || entry.detectTenpai),
    ).toBe(true);
  });

  it("同じ問題から同じ根拠を返し入力を変更しない", () => {
    const question = agari("23444m567p678s234s", "4m");
    const original = structuredClone(question);
    const first = detectAgariTehaiPatterns(question);
    expect(detectAgariTehaiPatterns(question)).toEqual(first);
    expect(question).toEqual(original);
    const waiting = tenpai("456m88m22334p678s");
    const originalWaiting = structuredClone(waiting);
    const hits = detectTenpaiTehaiPatterns(waiting);
    expect(detectTenpaiTehaiPatterns(waiting)).toEqual(hits);
    expect(waiting).toEqual(originalWaiting);
    expect(hits.map(({ key }) => key)).toEqual([
      "kata-iipeikou",
      "kata-tanyao",
    ]);
  });
});

describe("matchesAgariTehaiPattern", () => {
  it("全パターンの判定と同じ結果を、1 つの形だけについて返す", () => {
    for (const question of [
      agari("123234m456p678s55z", "4p", { isTsumo: true }),
      agari("23444m567p678s234s", "4m"),
      agari("222m456p678s555z99m", "2m"),
    ]) {
      const hits = detectAgariTehaiPatterns(question).map(({ key }) => key);
      expect(
        TEHAI_PATTERN_KEYS.filter((key) =>
          matchesAgariTehaiPattern(question, key),
        ),
      ).toEqual(hits);
    }
  });
});

describe("和了形のパターン", () => {
  it("連風牌の符の数え方で丸めが変わると、ロンの明刻の注意も同じルールで出し分ける", () => {
    const results = [2, 4].map((doubleWindJantouFu) => {
      const question = agari("111455556678m11z", "1m", {
        jikaze: HaiKind.Ton,
        ruleConfig: { doubleWindJantouFu: doubleWindJantouFu as 2 | 4 },
      });
      const hit = detectAgariTehaiPatterns(question).find(
        ({ key }) => key === "ron-minkou",
      );
      return { fu: question.answer.fu, isHit: hit !== undefined };
    });
    // 2 符なら 40 → 44 符で 50 符に上がる。4 符なら 42 → 46 符でどちらも 50 符
    expect(results).toEqual([
      { fu: 40, isHit: true },
      { fu: 50, isHit: false },
    ]);
  });

  it("切り上げ満貫と立直で変わる支払いを読み替え候補にも反映する", () => {
    const payments = [false, true].map((kiriageMangan) => {
      const question = agari("23444m567p678s234s", "4m", {
        ruleConfig: { kiriageMangan },
        riichi: { uraDoraMarkers: [] },
        doraMarkers: [HaiKind.PinZu6],
      });
      const hit = detectAgariTehaiPatterns(question).find(
        ({ key }) => key === "machi-nijuu-kaishaku",
      );
      expect(hit?.evidence.kind).toBe("interpretations");
      if (hit?.evidence.kind !== "interpretations")
        throw new Error("読み替え候補がない");
      const selected = hit.evidence.candidates.find(
        (candidate) => candidate.isSelected,
      );
      expect(selected).toMatchObject({
        han: 4,
        fu: 30,
        payment: question.answer.payment,
      });
      return selected?.payment;
    });
    expect(payments).toEqual([
      { type: "ron", amount: 7700 },
      { type: "ron", amount: 8000 },
    ]);
  });

  it("待ちの取り方で点数が変わる手に、全候補を根拠として付ける", () => {
    const hit = findAgari("machi-nijuu-kaishaku", "123455667m11p333z", "6m", {
      isTsumo: true,
    });
    expect(hit?.evidence.kind).toBe("interpretations");
    if (hit?.evidence.kind !== "interpretations") return;
    expect(
      hit.evidence.candidates.map(({ machiType, machiFu, fu }) => ({
        machiType,
        machiFu,
        fu,
      })),
    ).toEqual([
      { machiType: "Kanchan", machiFu: 2, fu: 40 },
      { machiType: "Ryanmen", machiFu: 0, fu: 30 },
    ]);
    expect(new Set(hit.evidence.candidates.map(({ key }) => key)).size).toBe(2);
  });

  it("待ち符が違っても、丸めて同じ点数になる手には付けない", () => {
    const question = agari("23444m567p678s222z", "4m");
    expect(
      resolveMentsuBreakdowns(question.tehai, question).map(
        ({ machiFu, fu }) => ({ machiFu, fu }),
      ),
    ).toEqual([
      { machiFu: 2, fu: 40 },
      { machiFu: 0, fu: 40 },
    ]);
    expect(
      findAgari("machi-nijuu-kaishaku", "23444m567p678s222z", "4m"),
    ).toBeUndefined();
  });

  it("待ちの取り方で符が変わっても、満貫以上で同じ点数なら付けない", () => {
    expect(
      findAgari("machi-nijuu-kaishaku", "123455667m11p333z", "6m", {
        isTsumo: true,
        // 1p がドラ 4 枚分。1 翻 → 5 翻で満貫
        doraMarkers: [HaiKind.PinZu9, HaiKind.PinZu9],
      }),
    ).toBeUndefined();
  });

  it("役なしの読みしか比較相手がなければ二重解釈にしない", () => {
    expect(
      findAgari("machi-nijuu-kaishaku", "123345m456p678s88p", "3m"),
    ).toBeUndefined();
  });

  it("役牌雀頭で平和にならない順子手を雀頭と符の根拠付きで返す", () => {
    const hit = findAgari("pinfu-kuzure", "123234m456p678s55z", "4p", {
      isTsumo: true,
    });
    expect(hit?.evidence.kind).toBe("agari");
    if (hit?.evidence.kind !== "agari") return;
    expect(hit.evidence.candidate.isSelected).toBe(true);
    expect(hit.evidence.blockIndexes).toEqual([2, 4]);
    expect(
      hit.evidence.blockIndexes.map(
        (index) =>
          hit.evidence.kind === "agari" &&
          hit.evidence.candidate.breakdown.blocks[index]?.kind,
      ),
    ).toContain("Jantou");
    expect(hit.evidence.fuDetails).toEqual([
      expect.objectContaining({
        fu: 2,
        spec: { kind: "jantou", reasons: ["sangenpai"] },
      }),
    ]);
  });

  it("嵌張で平和にならない順子手は和了位置の待ち符を返す", () => {
    const hit = findAgari("pinfu-kuzure", "123m456p678s234s88p", "5p", {
      isTsumo: true,
    });
    expect(hit?.evidence.kind).toBe("agari");
    if (hit?.evidence.kind !== "agari") return;
    expect(hit.evidence.fuDetails).toEqual([
      expect.objectContaining({
        fu: 2,
        spec: { kind: "machi", machi: "kanchan" },
      }),
    ]);
  });

  it.each([
    ["123345m456p678s88p", "3m"],
    ["234m456p678s22p234s", "4m"],
    ["111222333m456p88s", "6p"],
    ["22223333444466s", "4s"],
    ["1133m2244p5577s55z", "5z"],
    ["234m456p678s22p[2-34s]", "4m"],
  ])("平和・刻子の採用・役満・副露を平和崩れと混同しない: %s", (mpsz, hai) => {
    expect(findAgari("pinfu-kuzure", mpsz, hai)).toBeUndefined();
  });

  it("食い平和の加符を返しツモや門前には付けない", () => {
    const mpsz = "234m456p678s22p[2-34s]";
    const hit = findAgari("kui-pinfu", mpsz, "4m");
    expect(hit?.evidence.kind).toBe("agari");
    if (hit?.evidence.kind !== "agari") return;
    expect(hit.evidence.blockIndexes).toEqual([0, 1, 2, 3, 4]);
    expect(hit.evidence.fuDetails).toEqual([
      expect.objectContaining({ fu: 10, spec: { kind: "kuiPinfu" } }),
    ]);
    expect(
      findAgari("kui-pinfu", mpsz, "4m", { isTsumo: true }),
    ).toBeUndefined();
    expect(findAgari("kui-pinfu", "234m456p678s22p234s", "4m")).toBeUndefined();
  });

  it("内訳がない問題から食い平和を推測しない", () => {
    const question = agari("234m456p678s22p[2-34s]", "4m");
    expect(
      detectAgariTehaiPatterns({ ...question, fuDetails: undefined }).map(
        ({ key }) => key,
      ),
    ).not.toContain("kui-pinfu");
  });

  it.each([
    ["pinfu-kuzure", "123234m456p678s55z", "4p", true],
    ["ron-minkou", "222m456p678s555z99m", "2m", false],
  ] as const)(
    "符内訳がなくても面子から読める根拠を保持する: %s",
    (key, mpsz, hai, isTsumo) => {
      const question = agari(mpsz, hai, { isTsumo });
      const hit = detectAgariTehaiPatterns({
        ...question,
        fuDetails: undefined,
      }).find((entry) => entry.key === key);
      expect(hit?.evidence.kind).toBe("agari");
      if (hit?.evidence.kind !== "agari") return;
      expect(hit.evidence.fuDetails).toEqual([]);
      expect(hit.evidence.candidate.isSelected).toBe(true);
    },
  );

  it("ロンで完成した手の内の刻子だけを強調する", () => {
    const hit = findAgari("ron-minkou", "222m456p678s555z99m", "2m");
    expect(hit?.evidence.kind).toBe("agari");
    if (hit?.evidence.kind !== "agari") return;
    expect(hit.evidence.blockIndexes).toHaveLength(1);
    expect(
      hit.evidence.candidate.breakdown.blocks[hit.evidence.blockIndexes[0]],
    ).toMatchObject({
      kind: "Mentsu",
      row: {
        isOpen: true,
        isExposed: false,
        agariHaiIndex: 2,
        mentsu: { hais: [1, 1, 1] },
      },
    });
    expect(
      findAgari("ron-minkou", "222m456p678s555z99m", "2m", { isTsumo: true }),
    ).toBeUndefined();
  });

  it.each([
    ["中張の +2 符が切り上げに収まる", "222m456p678s333p88s", "2m"],
    ["么九の +4 符が切り上げに収まる", "111m456p678s22p555z", "1m"],
  ])("暗刻と数えても点数が同じ手には付けない: %s", (_label, mpsz, hai) => {
    expect(findAgari("ron-minkou", mpsz, hai)).toBeUndefined();
  });

  it("満貫で頭打ちになる手は、暗刻と数えて符が上がっても付けない", () => {
    const mpsz = "222m456p678s555z99m";
    expect(findAgari("ron-minkou", mpsz, "2m")).toBeDefined();
    expect(
      findAgari("ron-minkou", mpsz, "2m", {
        doraMarkers: [HaiKind.ManZu8, HaiKind.ManZu1],
      }),
    ).toBeUndefined();
  });

  it("符が同じでも、暗刻と数えると三暗刻が付く手には付ける", () => {
    const question = agari("222m444p666s55p678m", "2m");
    expect(question.answer).toMatchObject({ han: 1, fu: 40 });
    expect(findAgari("ron-minkou", "222m444p666s55p678m", "2m")).toBeDefined();
  });

  it("満貫を超えていても、暗刻と数えると四暗刻になる手には付ける", () => {
    expect(findAgari("ron-minkou", "222m444p666s888s55p", "2m")).toBeDefined();
  });

  it.each([
    ["456p678s555z99m[2=22m]", "6p"],
    ["456p678s555z99m(2222m)", "6p"],
    ["222234m555p777s66z", "2m"],
  ])("副露・暗槓・非採用の明刻をロン明刻化としない: %s", (mpsz, hai) => {
    expect(findAgari("ron-minkou", mpsz, hai)).toBeUndefined();
  });

  it.each([
    ["111222333m456p88s", "6p"],
    ["11123455566677m", "7m"],
  ])("三連刻に限らず順子と刻子を読み替える候補を返す: %s", (mpsz, hai) => {
    expect(
      findAgari("shuntsu-koutsu-yomikae", mpsz, hai, { isTsumo: true })
        ?.evidence.kind,
    ).toBe("interpretations");
  });

  it("和了位置だけが違う候補を順子刻子の読み替えにしない", () => {
    expect(
      findAgari("shuntsu-koutsu-yomikae", "23444m567p678s222z", "4m"),
    ).toBeUndefined();
  });

  it("7種各2枚の二盃口形を雀頭単騎でも検出する", () => {
    const hit = findAgari("chiitoitsu-ryanpeikou", "223344m556677p88s", "8s");
    expect(hit?.evidence.kind).toBe("chiitoitsu");
    if (hit?.evidence.kind !== "chiitoitsu") return;
    expect(hit.evidence.pairs).toEqual(parseHais("234m567p8s"));
    expect(hit.evidence.candidate.yakuResult).toContainEqual(["Ryanpeikou", 3]);
  });

  it.each([
    ["112222333344m55p", "4m"],
    ["1133m2244p5577s55z", "5z"],
    ["234m556677p88s[2-34m]", "8s"],
    ["223344m88s[5=55z][1-23p]", "8s"],
  ])(
    "4枚使い・面子解釈なし・副露を七対子形の二盃口にしない: %s",
    (mpsz, hai) => {
      expect(
        findAgari("chiitoitsu-ryanpeikou", mpsz, hai, { isTsumo: true }),
      ).toBeUndefined();
    },
  );

  it("連風牌4符・切り上げ・立直・裏ドラを含む問題と候補の採点を揃える", () => {
    for (const doubleWindJantouFu of [2, 4] as const) {
      for (const kiriageMangan of [false, true]) {
        const question = agari("123234m456p678s11z", "4p", {
          isTsumo: true,
          jikaze: HaiKind.Ton,
          ruleConfig: { doubleWindJantouFu, kiriageMangan },
          doraMarkers: [HaiKind.ManZu1],
          riichi: { uraDoraMarkers: [HaiKind.PinZu3] },
        });
        const hit = detectAgariTehaiPatterns(question).find(
          ({ key }) => key === "pinfu-kuzure",
        );
        expect(hit?.evidence.kind).toBe("agari");
        if (hit?.evidence.kind !== "agari") continue;
        expect(hit.evidence.candidate).toMatchObject({
          han: question.answer.han,
          fu: question.answer.fu,
          payment: question.answer.payment,
          isSelected: true,
        });
      }
    }
  });
});

describe("聴牌形のパターン", () => {
  it("一盃口から二盃口になるだけの待ちを一盃口なしと扱わない", () => {
    expect(findTenpai("kata-iipeikou", "223344m55667p88s")).toBeUndefined();
  });

  it("ツモとロンで採用役が違っても和了方法を混ぜずに比較する", () => {
    expect(findTenpai("kata-iipeikou", "11222233334m55p")?.evidence).toEqual({
      kind: "waits",
      comparisons: [
        {
          yaku: ["Iipeikou", "Ryanpeikou"],
          isTsumo: true,
          present: parseHais("4m"),
          absent: parseHais("1m5p"),
        },
        {
          yaku: ["Iipeikou", "Ryanpeikou"],
          isTsumo: false,
          present: parseHais("14m"),
          absent: parseHais("5p"),
        },
      ],
    });
  });
  it("一盃口のある4pとない1pを和了方法ごとに返す", () => {
    const hit = findTenpai("kata-iipeikou", "456m88m22334p678s");
    expect(hit?.evidence).toEqual({
      kind: "waits",
      comparisons: [true, false].map((isTsumo) => ({
        yaku: ["Iipeikou", "Ryanpeikou"],
        isTsumo,
        present: parseHais("4p"),
        absent: parseHais("1p"),
      })),
    });
    expect(findTenpai("kata-iipeikou", "223344p23m678s88m")).toBeUndefined();
  });

  it("完成した1つずれの順子手に崩れ一盃口を付けない", () => {
    expect(
      detectAgariTehaiPatterns(agari("456m88m122334p678s", "4p")).map(
        ({ key }) => key,
      ),
    ).not.toContain("kata-iipeikou");
  });

  it("断么九のある4mとない1mをロン役なしも含めて比較する", () => {
    const hit = findTenpai("kata-tanyao", "23m456p66p678s777s");
    expect(hit?.evidence).toEqual({
      kind: "waits",
      comparisons: [true, false].map((isTsumo) => ({
        yaku: ["Tanyao"],
        isTsumo,
        present: parseHais("4m"),
        absent: parseHais("1m"),
      })),
    });
  });

  it.each(["34m456p66p678s777s", "23m456p66p678s111s"])(
    "全待ちで断么九の有無が同じなら片断么九にしない: %s",
    (mpsz) => {
      expect(findTenpai("kata-tanyao", mpsz)).toBeUndefined();
    },
  );

  it.each([
    ["23m234p234s678s88p", "SanshokuDoujun", "4m", "1m"],
    ["12345678m234p55s", "Ikkitsuukan", "9m", "36m"],
  ])(
    "三色と一通はそれぞれの待ち差を根拠に残す: %s",
    (mpsz, yaku, present, absent) => {
      expect(findTenpai("takame-sanshoku-ittsu", mpsz)?.evidence).toEqual({
        kind: "waits",
        comparisons: [true, false].map((isTsumo) => ({
          yaku: [yaku],
          isTsumo,
          present: parseHais(present),
          absent: parseHais(absent),
        })),
      });
    },
  );

  it("高めは、役が付く待ちのどれもが付かない待ちのどれよりも高い比較だけに付ける", () => {
    const rng = mulberry32(7);
    let hits = 0;
    for (let i = 0; i < 1500; i++) {
      const question = generateValidTenpaiScoreQuestion({ rng });
      if (!question) continue;
      const hit = detectTenpaiTehaiPatterns(question).find(
        ({ key }) => key === "takame-sanshoku-ittsu",
      );
      if (hit?.evidence.kind !== "waits") continue;
      hits++;
      for (const { isTsumo, present, absent } of hit.evidence.comparisons) {
        const totalOf = (hai: number) => {
          const wait = question.waits.find((entry) => entry.agariHai === hai);
          const scored = isTsumo ? wait?.tsumo : wait?.ron;
          return scored ? getPaymentTotal(scored.answer.payment) : 0;
        };
        expect(Math.min(...present.map(totalOf))).toBeGreaterThan(
          Math.max(...absent.map(totalOf)),
        );
      }
    }
    expect(hits).toBeGreaterThan(0);
  });

  it("三色も一通もない待ちには高めを付けない", () => {
    expect(
      findTenpai("takame-sanshoku-ittsu", "456m88m22334p678s"),
    ).toBeUndefined();
  });

  it("白ならロン可能、3sはツモ三暗刻だけの片和了りを検出する", () => {
    expect(findTenpai("kata-agari", "111m222p33s55z[6-78s]")?.evidence).toEqual(
      {
        kind: "ron-availability",
        canRon: parseHais("5z"),
        cannotRon: parseHais("3s"),
      },
    );
  });

  it.each(["456m88m22334p678s", "123m456p789s33z44z"])(
    "全待ちロン可能または全待ちロン役なしなら片和了りにしない: %s",
    (mpsz) => {
      expect(findTenpai("kata-agari", mpsz)).toBeUndefined();
    },
  );

  it("ツモ役なしのある白バックは現行の入力境界で拒否される", () => {
    const parsed = parseTehai("22m55z123p[4-56p][6-78s]");
    if (!parsed) throw new Error("テスト牌姿が不正");
    const result = buildTenpaiScoreQuestion({
      ...SCENE,
      tehai: validateTehai13(parsed)._unsafeUnwrap(),
    });
    expect(result.isErr() && result.error).toBe("noYakuTsumo");
  });
});
