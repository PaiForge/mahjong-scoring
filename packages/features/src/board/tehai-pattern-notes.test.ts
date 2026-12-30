import { parseHais, TEHAI_PATTERN_KEYS } from "@mahjong-scoring/core";
import type {
  ScoreYakuId,
  TehaiPatternHit,
  TehaiPatternKey,
} from "@mahjong-scoring/core";
import { messages as en } from "@mahjong-scoring/messages/en";
import { messages as ja } from "@mahjong-scoring/messages/ja";
import { describe, expect, it } from "vitest";

import { tehaiPatternNotesOf } from "./tehai-pattern-notes";

const hais = (mpsz: string) => parseHais(mpsz);

/** 待ち間の比較 1 つ（判定が返す根拠と同じ形） */
const comparison = (
  yaku: readonly ScoreYakuId[],
  isTsumo: boolean,
  present: string,
  absent: string,
) => ({ yaku, isTsumo, present: hais(present), absent: hais(absent) });

const waitsHit = (
  key: TehaiPatternKey,
  comparisons: readonly ReturnType<typeof comparison>[],
): TehaiPatternHit => ({ key, evidence: { kind: "waits", comparisons } });

describe("tehaiPatternNotesOf", () => {
  it("和了形のパターンは名前と説明だけで、待ちの比較を持たない", () => {
    const notes = tehaiPatternNotesOf([
      {
        key: "machi-nijuu-kaishaku",
        evidence: { kind: "interpretations", candidates: [] },
      },
      {
        key: "chiitoitsu-ryanpeikou",
        evidence: {
          kind: "chiitoitsu",
          candidate: undefined as never,
          pairs: [],
        },
      },
    ]);
    expect(notes).toEqual([
      { key: "machi-nijuu-kaishaku", yaku: "both", comparisons: [] },
      { key: "chiitoitsu-ryanpeikou", yaku: "both", comparisons: [] },
    ]);
  });

  it("ツモとロンで分かれ方が同じ比較は 1 組にまとめ、和了方法を名乗らない", () => {
    const [note] = tehaiPatternNotesOf([
      waitsHit("kata-iipeikou", [
        comparison(["Iipeikou", "Ryanpeikou"], true, "4p", "1p"),
        comparison(["Iipeikou", "Ryanpeikou"], false, "4p", "1p"),
      ]),
    ]);
    expect(note.comparisons).toEqual([
      { agari: "any", yaku: "both", present: hais("4p"), absent: hais("1p") },
    ]);
  });

  it("ツモとロンで分かれ方が違う比較は和了方法ごとに残す", () => {
    const [note] = tehaiPatternNotesOf([
      waitsHit("kata-tanyao", [
        comparison(["Tanyao"], true, "47m", "1m"),
        comparison(["Tanyao"], false, "4m", "17m"),
      ]),
    ]);
    expect(note.comparisons.map(({ agari }) => agari)).toEqual([
      "tsumo",
      "ron",
    ]);
  });

  it("ロンだけ割れる比較はロンを名乗る", () => {
    const [note] = tehaiPatternNotesOf([
      waitsHit("kata-iipeikou", [
        comparison(["Iipeikou", "Ryanpeikou"], false, "4p", "1p"),
      ]),
    ]);
    expect(note.comparisons.map(({ agari }) => agari)).toEqual(["ron"]);
  });

  it("片和了りはロンできる待ちとできない待ちを分ける", () => {
    const [note] = tehaiPatternNotesOf([
      {
        key: "kata-agari",
        evidence: {
          kind: "ron-availability",
          canRon: hais("5z"),
          cannotRon: hais("3s"),
        },
      },
    ]);
    expect(note.comparisons).toEqual([
      { agari: "any", yaku: "both", present: hais("5z"), absent: hais("3s") },
    ]);
  });

  it("片和了りの手では、ロンできない待ちをロンの役の比較から外す", () => {
    const kataAgari: TehaiPatternHit = {
      key: "kata-agari",
      evidence: {
        kind: "ron-availability",
        canRon: hais("4m"),
        cannotRon: hais("1m"),
      },
    };
    // ロンに役が無い 1m は、判定ではロンでも「断么九が付かない待ち」に数えられる
    const [tanyao] = tehaiPatternNotesOf([
      waitsHit("kata-tanyao", [
        comparison(["Tanyao"], true, "4m", "1m"),
        comparison(["Tanyao"], false, "4m", "1m"),
      ]),
      kataAgari,
    ]);
    // ロンの比較は付かない側が空になって消え、ツモの比較だけが残る
    expect(tanyao.comparisons).toEqual([
      { agari: "tsumo", yaku: "both", present: hais("4m"), absent: hais("1m") },
    ]);

    // ロンできる待ちが付かない側に残るなら、ロンの比較はその待ちだけで残す
    const [iipeikou] = tehaiPatternNotesOf([
      waitsHit("kata-iipeikou", [
        comparison(["Iipeikou", "Ryanpeikou"], false, "4m", "17m"),
      ]),
      kataAgari,
    ]);
    expect(iipeikou.comparisons).toEqual([
      { agari: "ron", yaku: "both", present: hais("4m"), absent: hais("7m") },
    ]);
  });

  it.each(["yaku", "han", "fu", "cannotRon"] as const)(
    "待ち変化は何が変わるか（%s）を辞書の出し分けに渡し、待ちの牌は並べない",
    (kind) => {
      expect(
        tehaiPatternNotesOf([
          {
            key: "machi-henka",
            evidence: { kind: "machi-henka", henka: { kind, changed: [] } },
          },
        ]),
      ).toEqual([
        { key: "machi-henka", yaku: "both", henka: kind, comparisons: [] },
      ]);
    },
  );

  it("高めの注意書きは割れる役を辞書の出し分けに渡す", () => {
    const sanshoku = [
      comparison(["SanshokuDoujun"], true, "4m", "1m"),
      comparison(["SanshokuDoujun"], false, "4m", "1m"),
    ];
    const ittsu = [
      comparison(["Ikkitsuukan"], true, "9m", "36m"),
      comparison(["Ikkitsuukan"], false, "9m", "36m"),
    ];
    const yakuOf = (comparisons: typeof sanshoku) =>
      tehaiPatternNotesOf([waitsHit("takame-sanshoku-ittsu", comparisons)])[0];
    expect(yakuOf(sanshoku).yaku).toBe("sanshoku");
    expect(yakuOf(ittsu).yaku).toBe("ittsu");
    const both = yakuOf([...sanshoku, ...ittsu]);
    expect(both.yaku).toBe("both");
    expect(both.comparisons.map(({ yaku }) => yaku)).toEqual([
      "sanshoku",
      "ittsu",
    ]);
  });
});

describe("辞書との対応", () => {
  it.each([
    ["ja", ja],
    ["en", en],
  ] as const)(
    "%s はすべてのパターンの名前と説明を持つ",
    (_locale, messages) => {
      const { patterns } = messages.tehaiPatterns;
      expect(Object.keys(patterns).sort()).toEqual(
        [...TEHAI_PATTERN_KEYS].sort(),
      );
      for (const entry of Object.values(patterns)) {
        expect(entry.name).not.toBe("");
        expect(entry.summary).not.toBe("");
      }
    },
  );

  it("待ちの比較を出すパターンは「付く」「付かない」の文言を持つ", () => {
    const { patterns } = ja.tehaiPatterns;
    for (const key of [
      "kata-iipeikou",
      "kata-tanyao",
      "takame-sanshoku-ittsu",
      "kata-agari",
    ] as const) {
      expect(patterns[key]).toHaveProperty("present");
      expect(patterns[key]).toHaveProperty("absent");
    }
  });
});
