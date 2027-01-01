import { describe, expect, it } from "vitest";
import { HaiKind } from "@pai-forge/riichi-mahjong";
import { parseProblemDraft, type ProblemDraft } from "./draft";
import { archiveIdentityInput } from "./identity";
import { rebuildAgariQuestion, rebuildTenpaiQuestion } from "./rebuild";
import { STANDARD_RULES } from "./test-fixtures";

/** 牌の列を MPSZ 風に書くための略記（萬子 1〜9 → 0〜8 など） */
const m = (n: number) => n - 1;
const p = (n: number) => 8 + n;
const s = (n: number) => 17 + n;

/** 和了形の下書き（門前の清一色。子のツモ・東場の南家・表ドラ表示牌は北・リーチなし） */
function draft(overrides: Partial<ProblemDraft> = {}): ProblemDraft {
  return {
    kind: "agari-score",
    tableFormat: "yonma",
    hand: "1234566667789m",
    agariHai: "5m",
    isTsumo: true,
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: "4z",
    isRiichi: false,
    uraDoraMarkers: "",
    nukiPeiCount: 0,
    ...overrides,
  };
}

describe("parseProblemDraft（和了形）", () => {
  it("牌姿と和了牌を分けて書いた下書きを、和了牌を含む理牌済みの盤面にする", () => {
    const parsed = parseProblemDraft(draft())._unsafeUnwrap();

    expect(parsed).toEqual({
      kind: "agari-score",
      schemaVersion: 1,
      payload: {
        hand: {
          closed: [1, 2, 3, 4, 5, 5, 6, 6, 6, 6, 7, 7, 8, 9].map(m),
          exposed: [],
        },
        agariHai: m(5),
        isTsumo: true,
        jikaze: HaiKind.Nan,
        bakaze: HaiKind.Ton,
        doraMarkers: [HaiKind.Pei],
        riichi: null,
      },
    });
  });

  it("返した盤面は標準ルールで問題に組み立てられる", () => {
    const parsed = parseProblemDraft(draft())._unsafeUnwrap();
    if (parsed.kind !== "agari-score") throw new Error("和了形のはず");

    const question = rebuildAgariQuestion(
      parsed.payload,
      STANDARD_RULES,
    )._unsafeUnwrap();

    expect(question.agariHai).toBe(m(5));
    expect(question.isTsumo).toBe(true);
  });

  it("牌の間の空白は読み飛ばす", () => {
    const spaced = parseProblemDraft(
      draft({
        hand: " 123456m 6667789m ",
        agariHai: " 5m",
        doraMarkers: "4z ",
      }),
    )._unsafeUnwrap();

    expect(spaced).toEqual(parseProblemDraft(draft())._unsafeUnwrap());
  });

  it("手牌の並びが違っても同じ問題になる", () => {
    const reordered = parseProblemDraft(
      draft({ hand: "9876m6667m54321m" }),
    )._unsafeUnwrap();

    expect(archiveIdentityInput(reordered)).toBe(
      archiveIdentityInput(parseProblemDraft(draft())._unsafeUnwrap()),
    );
  });

  it("ロン・自風・場風を盤面に写す", () => {
    const parsed = parseProblemDraft(
      draft({ isTsumo: false, jikaze: HaiKind.Ton, bakaze: HaiKind.Nan }),
    )._unsafeUnwrap();

    expect(parsed.payload).toMatchObject({
      isTsumo: false,
      jikaze: HaiKind.Ton,
      bakaze: HaiKind.Nan,
    });
  });

  it("リーチしていれば裏ドラ表示牌を持ち、していなければ裏ドラの欄を読まない", () => {
    const riichi = parseProblemDraft(
      draft({ isRiichi: true, uraDoraMarkers: "3p" }),
    )._unsafeUnwrap();
    const noRiichi = parseProblemDraft(
      draft({ isRiichi: false, uraDoraMarkers: "読めない文字" }),
    )._unsafeUnwrap();

    expect(riichi.payload.riichi).toEqual({ uraDoraMarkers: [p(3)] });
    expect(noRiichi.payload.riichi).toBeNull();
  });

  it("表示牌は書いた順のまま持つ（理牌しない）", () => {
    // 暗槓 1 つで表示牌は 2 枚。筒子 → 萬子の順に書く
    const parsed = parseProblemDraft(
      draft({
        hand: "23455m678p99s(1111z)",
        agariHai: "5m",
        doraMarkers: "9p2s",
        isRiichi: true,
        uraDoraMarkers: "7z1p",
      }),
    )._unsafeUnwrap();

    expect(parsed.payload.doraMarkers).toEqual([p(9), s(2)]);
    expect(parsed.payload.riichi).toEqual({
      uraDoraMarkers: [HaiKind.Chun, p(1)],
    });
  });

  it("副露は面子ブロックの順に、鳴いた牌と鳴き元を持って写す", () => {
    const parsed = parseProblemDraft(
      draft({
        hand: "5m666s[2-34m][5+55z]{1=111^s}",
        agariHai: "5m",
        doraMarkers: "9p9p",
      }),
    )._unsafeUnwrap();

    expect(parsed.payload.hand).toEqual({
      closed: [m(5), m(5), s(6), s(6), s(6)],
      exposed: [
        { type: "chi", hais: [m(2), m(3), m(4)], nakiHai: m(2) },
        {
          type: "pon",
          hais: [HaiKind.Haku, HaiKind.Haku, HaiKind.Haku],
          from: "shimocha",
        },
        { type: "kakan", hais: [s(1), s(1), s(1), s(1)], from: "toimen" },
      ],
    });
  });

  it("三麻の下書きは抜いた北の枚数を持つ三麻の版になる", () => {
    const parsed = parseProblemDraft(
      draft({
        tableFormat: "sanma",
        hand: "1199m123456p789s",
        agariHai: "9m",
        nukiPeiCount: 2,
        doraMarkers: "5z",
      }),
    )._unsafeUnwrap();

    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.payload).toMatchObject({ sanma: { nukiPeiCount: 2 } });
  });

  it("四麻の下書きは抜いた北の枚数を読まず、三麻の欄を持たない", () => {
    const parsed = parseProblemDraft(
      draft({ nukiPeiCount: 3 }),
    )._unsafeUnwrap();

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.payload).not.toHaveProperty("sanma");
  });

  it.each([
    ["手牌が空", { hand: "" }, "unreadableHand"],
    ["手牌に使えない文字", { hand: "123x" }, "unreadableHand"],
    ["方向注釈の無い副露", { hand: "5m66s123456789p[555z]" }, "unreadableHand"],
    ["和了牌が空", { agariHai: "" }, "unreadableAgariHai"],
    ["和了牌が 2 枚", { agariHai: "55m" }, "unreadableAgariHai"],
    ["和了牌が面子ブロック", { agariHai: "(5555m)" }, "unreadableAgariHai"],
    ["表ドラ表示牌が読めない", { doraMarkers: "8z" }, "unreadableDoraMarkers"],
    [
      "裏ドラ表示牌が読めない",
      { isRiichi: true, uraDoraMarkers: "m" },
      "unreadableUraDoraMarkers",
    ],
    ["手牌に赤 5", { hand: "1234066667789m" }, "akaHai"],
    ["和了牌に赤 5", { agariHai: "0m" }, "akaHai"],
    ["表ドラ表示牌に赤 5", { doraMarkers: "0p" }, "akaHai"],
    ["裏ドラ表示牌に赤 5", { isRiichi: true, uraDoraMarkers: "0s" }, "akaHai"],
  ] as const)("%s は読めない理由を返す", (_name, overrides, expected) => {
    expect(parseProblemDraft(draft(overrides))._unsafeUnwrapErr()).toBe(
      expected,
    );
  });

  it.each([
    ["手牌が 1 枚足りない", { hand: "123456666778m" }, "invalidHaiCount"],
    ["表ドラ表示牌が無い", { doraMarkers: "" }, "invalidDoraMarkerCount"],
    [
      "リーチしているのに裏ドラ表示牌が無い",
      { isRiichi: true, uraDoraMarkers: "" },
      "invalidUraDoraMarkerCount",
    ],
    ["同じ牌が 5 枚", { doraMarkers: "6m" }, "tooManyCopies"],
    ["風でない自風", { jikaze: HaiKind.Haku }, "malformed"],
    [
      "役が無い",
      {
        hand: "234m456p23478s11z",
        agariHai: "9s",
        isTsumo: false,
        doraMarkers: "5z",
      },
      "noYaku",
    ],
    [
      "三麻の卓に無い牌",
      { tableFormat: "sanma", nukiPeiCount: 0 },
      "notOnSanmaTable",
    ],
  ] as const)(
    "%s は保存の検証が受け付けない理由を返す",
    (_name, overrides, expected) => {
      expect(parseProblemDraft(draft(overrides))._unsafeUnwrapErr()).toBe(
        expected,
      );
    },
  );
});

describe("parseProblemDraft（聴牌形）", () => {
  /** 両面待ちの聴牌形（13 枚） */
  const tenpaiDraft = (overrides: Partial<ProblemDraft> = {}) =>
    draft({
      kind: "tenpai-score",
      hand: "234m456p23478s55z",
      doraMarkers: "1z",
      ...overrides,
    });

  it("和了牌とツモ / ロンの欄を読まずに 13 枚の盤面にする", () => {
    const parsed = parseProblemDraft(
      tenpaiDraft({ agariHai: "読めない文字", isTsumo: false }),
    )._unsafeUnwrap();

    expect(parsed).toEqual({
      kind: "tenpai-score",
      schemaVersion: 1,
      payload: {
        hand: {
          closed: [
            m(2),
            m(3),
            m(4),
            p(4),
            p(5),
            p(6),
            s(2),
            s(3),
            s(4),
            s(7),
            s(8),
            HaiKind.Haku,
            HaiKind.Haku,
          ],
          exposed: [],
        },
        jikaze: HaiKind.Nan,
        bakaze: HaiKind.Ton,
        doraMarkers: [HaiKind.Ton],
        riichi: null,
      },
    });
  });

  it("返した盤面は標準ルールで待ちを列挙できる", () => {
    const parsed = parseProblemDraft(tenpaiDraft())._unsafeUnwrap();
    if (parsed.kind !== "tenpai-score") throw new Error("聴牌形のはず");

    const question = rebuildTenpaiQuestion(
      parsed.payload,
      STANDARD_RULES,
    )._unsafeUnwrap();

    expect(question.waits.map((wait) => wait.agariHai)).toEqual([s(6), s(9)]);
  });

  it("三麻の聴牌形は受け付けない", () => {
    expect(
      parseProblemDraft(
        tenpaiDraft({ tableFormat: "sanma" }),
      )._unsafeUnwrapErr(),
    ).toBe("sanmaTenpai");
  });

  it("待ちが 1 つの聴牌形は保存の検証が受け付けない", () => {
    expect(
      parseProblemDraft(
        tenpaiDraft({ hand: "234m456p234s1115z" }),
      )._unsafeUnwrapErr(),
    ).toBe("tooFewWaits");
  });
});
