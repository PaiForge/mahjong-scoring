import { HaiKind } from "@mahjong-scoring/core";
import {
  agariRequest,
  ankanRiichiAgariQuestion,
  meldedAgariQuestion,
  noYakuRonTenpaiQuestion,
  riichiTenpaiQuestion,
  sanmaAgariQuestion,
  tenpaiRequest,
} from "@mahjong-scoring/core/problem/archive/test-fixtures";
import { describe, expect, it } from "vitest";

import { problemSummaryOf } from "./problem-summary";

const {
  ManZu1,
  ManZu2,
  ManZu3,
  ManZu4,
  ManZu5,
  ManZu6,
  PinZu2,
  PinZu3,
  PinZu4,
  PinZu5,
  PinZu6,
  PinZu7,
  PinZu8,
  PinZu9,
  SouZu1,
  SouZu3,
  SouZu5,
  SouZu6,
  SouZu7,
  SouZu8,
  SouZu9,
  Ton,
  Nan,
  Sha,
  Pei,
  Haku,
  Hatsu,
} = HaiKind;

describe("problemSummaryOf", () => {
  it("和了形・副露あり: 和了牌と和了り方、鳴いた順の副露を種別と牌だけで持つ", () => {
    expect(problemSummaryOf(agariRequest(meldedAgariQuestion()))).toStrictEqual(
      {
        kind: "agari-score",
        bakaze: Ton,
        jikaze: Nan,
        agari: { hai: ManZu6, isTsumo: true },
        isRiichi: false,
        closed: [ManZu6, ManZu6],
        exposed: [
          { type: "chi", hais: [ManZu2, ManZu3, ManZu4] },
          { type: "pon", hais: [Haku, Haku, Haku] },
          { type: "daiminkan", hais: [PinZu9, PinZu9, PinZu9, PinZu9] },
          { type: "kakan", hais: [SouZu1, SouZu1, SouZu1, SouZu1] },
        ],
        doraMarkers: [Pei, ManZu1, SouZu5],
      },
    );
  });

  it("三麻の和了形は抜いた北の枚数を持つ（四麻はキーごと持たない）", () => {
    expect(
      problemSummaryOf(agariRequest(sanmaAgariQuestion())).sanma,
    ).toStrictEqual({ nukiPeiCount: 2 });
    expect(
      problemSummaryOf(agariRequest(meldedAgariQuestion())),
    ).not.toHaveProperty("sanma");
  });

  it("和了形・リーチあり: 純手牌は和了牌を含み、裏ドラ表示牌はリーチの有無だけになる", () => {
    expect(
      problemSummaryOf(agariRequest(ankanRiichiAgariQuestion())),
    ).toStrictEqual({
      kind: "agari-score",
      bakaze: Nan,
      jikaze: Sha,
      agari: { hai: SouZu9, isTsumo: true },
      isRiichi: true,
      closed: [
        ManZu1,
        ManZu2,
        ManZu3,
        ManZu4,
        ManZu5,
        ManZu6,
        SouZu3,
        SouZu3,
        SouZu7,
        SouZu8,
        SouZu9,
      ],
      exposed: [{ type: "ankan", hais: [PinZu2, PinZu2, PinZu2, PinZu2] }],
      doraMarkers: [Pei, ManZu1],
    });
  });

  it("ロンの和了形: isTsumo が false になる", () => {
    const { ron } = riichiTenpaiQuestion().waits[0];
    if (!ron) throw new Error("ロンの出題が無い");
    expect(problemSummaryOf(agariRequest(ron)).agari).toStrictEqual({
      hai: ron.agariHai,
      isTsumo: false,
    });
  });

  it("聴牌形・リーチあり: 13 枚の手牌と条件だけを持ち、待ちも和了も持たない", () => {
    expect(
      problemSummaryOf(tenpaiRequest(riichiTenpaiQuestion())),
    ).toStrictEqual({
      kind: "tenpai-score",
      bakaze: Ton,
      jikaze: Ton,
      isRiichi: true,
      closed: [
        ManZu2,
        ManZu3,
        ManZu4,
        PinZu3,
        PinZu4,
        PinZu5,
        PinZu6,
        PinZu7,
        SouZu5,
        SouZu5,
        SouZu6,
        SouZu7,
        SouZu8,
      ],
      exposed: [],
      doraMarkers: [Hatsu],
    });
  });

  it("聴牌形・リーチなし: isRiichi が false になる", () => {
    const summary = problemSummaryOf(tenpaiRequest(noYakuRonTenpaiQuestion()));
    expect(summary.isRiichi).toBe(false);
    expect(summary.closed).toStrictEqual([
      ManZu2,
      ManZu2,
      ManZu2,
      PinZu4,
      PinZu5,
      PinZu6,
      PinZu7,
      PinZu8,
      PinZu9,
      SouZu3,
      SouZu3,
      SouZu9,
      SouZu9,
    ]);
  });

  it("正解・裏ドラ表示牌を含まない（出力のキーは盤面から読める 8 つだけ）", () => {
    const common = [
      "bakaze",
      "closed",
      "doraMarkers",
      "exposed",
      "isRiichi",
      "jikaze",
      "kind",
    ];
    const keysOf = (value: object) => Object.keys(value).sort();
    const agari = problemSummaryOf(agariRequest(ankanRiichiAgariQuestion()));
    const tenpai = problemSummaryOf(tenpaiRequest(riichiTenpaiQuestion()));

    expect(keysOf(agari)).toStrictEqual(["agari", ...common]);
    expect(keysOf(tenpai)).toStrictEqual(common);
    expect(keysOf(agari.agari ?? {})).toStrictEqual(["hai", "isTsumo"]);
    expect(agari.exposed.map(keysOf)).toStrictEqual([["hais", "type"]]);
  });
});
