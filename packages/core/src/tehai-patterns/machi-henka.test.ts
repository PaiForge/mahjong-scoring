import { HaiKind, validateTehai13 } from "@pai-forge/riichi-mahjong";
import { describe, expect, it } from "vitest";
import { agariTehai } from "../test/tehai";
import {
  buildScoreQuestion,
  type ScoreQuestionBuildInput,
} from "../problem/score/build-question";
import { parseHais, parseTehai } from "../problem/score/mpsz-serializer";
import { buildTenpaiScoreQuestion } from "../problem/tenpai-score/generator";
import { SANMA_RULES, toSanmaRuleConfig } from "../rules/sanma";
import { resolveMachiHenka } from "./machi-henka";

const RIICHI = { uraDoraMarkers: [HaiKind.Sha] };

function agari(
  mpsz: string,
  hai: string,
  options: Partial<ScoreQuestionBuildInput> = {},
) {
  return buildScoreQuestion({
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [HaiKind.Sha],
    ruleConfig: {},
    tehai: agariTehai(mpsz),
    agariHai: parseHais(hai)[0],
    isTsumo: false,
    ...options,
  })._unsafeUnwrap();
}

/** 13 枚の聴牌形が、聴牌形の点数計算として組み立てられない理由 */
function tenpaiErrorOf(
  mpsz: string,
  options: Partial<Parameters<typeof buildTenpaiScoreQuestion>[0]> = {},
) {
  const built = buildTenpaiScoreQuestion({
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [HaiKind.Sha],
    ruleConfig: {},
    tehai: validateTehai13(parseTehai(mpsz)!)._unsafeUnwrap(),
    ...options,
  });
  return built.isErr() ? built.error : undefined;
}

const summaryOf = (question: ReturnType<typeof agari>) => {
  const henka = resolveMachiHenka(question);
  return (
    henka && {
      kind: henka.kind,
      changed: henka.changed.map(({ agariHai, answer }) => ({
        agariHai,
        han: answer.han,
        fu: answer.fu,
      })),
      hasTenpai: henka.tenpai !== undefined,
    }
  );
};

describe("resolveMachiHenka", () => {
  it("符が同じでも、別の待ちで役が増える手を拾う（断么九だけ → 三色も付く）", () => {
    // 3456s のノベタン。3s は断么九だけ、6s なら 345 の三色が付く
    const question = agari("345m567m345p33456s", "3s");
    expect(question.answer).toMatchObject({ han: 1, fu: 40 });
    expect(summaryOf(question)).toEqual({
      kind: "yaku",
      changed: [{ agariHai: parseHais("6s")[0], han: 3, fu: 40 }],
      hasTenpai: true,
    });
  });

  it("安めから高め、高めから安めのどちらの和了からも拾う", () => {
    const takame = agari("234m456p678s234s88p", "4m");
    const yasume = agari("123m456p678s234s88p", "1m");
    expect(resolveMachiHenka(takame)?.changed.map((q) => q.agariHai)).toEqual(
      parseHais("1m"),
    );
    expect(resolveMachiHenka(yasume)?.changed.map((q) => q.agariHai)).toEqual(
      parseHais("4m"),
    );
  });

  it("役が同じでドラの枚数だけが変わる手は、翻の違いとして拾う", () => {
    // 1m 表示でドラ 2m。2m・5m 待ちの 2m だけがドラになる
    const question = agari("345m456p678s234s88p", "5m", {
      doraMarkers: [HaiKind.ManZu1],
    });
    expect(summaryOf(question)).toEqual({
      kind: "han",
      changed: [
        {
          agariHai: parseHais("2m")[0],
          han: question.answer.han + 1,
          fu: question.answer.fu,
        },
      ],
      hasTenpai: true,
    });
  });

  it("役も翻数も同じで符だけが変わる手を拾う", () => {
    const question = agari("222m456p678s555z99m", "2m");
    expect(summaryOf(question)).toEqual({
      kind: "fu",
      changed: [{ agariHai: parseHais("9m")[0], han: 1, fu: 50 }],
      hasTenpai: true,
    });
  });

  it("変わらない待ちは外し、変わる待ちだけを同じ和了方法・局面で返す", () => {
    // 3 面待ち 34567m（2・5・8m）のうち、ドラの 8m だけが翻を変える
    const question = agari("34567m456p678s88p5m", "5m", {
      isTsumo: true,
      doraMarkers: [HaiKind.ManZu7],
      riichi: RIICHI,
    });
    const henka = resolveMachiHenka(question);
    expect(henka?.kind).toBe("han");
    expect(henka?.changed.map((q) => q.agariHai)).toEqual(parseHais("8m"));
    expect(henka?.changed[0]).toMatchObject({
      isTsumo: true,
      isRiichi: true,
      jikaze: question.jikaze,
      bakaze: question.bakaze,
      doraMarkers: question.doraMarkers,
      uraDoraMarkers: question.uraDoraMarkers,
    });
  });

  it.each([
    ["1 面待ち（嵌張）", "234m456p678s234s88p", "5p"],
    ["どの待ちでも役・翻・符が同じ", "234m567m345p67s99p8s", "8s"],
  ])("%s なら undefined", (_label, mpsz, hai) => {
    expect(resolveMachiHenka(agari(mpsz, hai))).toBeUndefined();
  });

  it("別の待ちに役が無くロンできないだけの手は、待ちをまとめて解く問題だけを返す", () => {
    // 777s の刻子があるので平和は付かない。4m なら断么九、1m は役なし
    const question = agari("234m456p66p678s777s", "4m");
    const henka = resolveMachiHenka(question);
    expect(henka?.kind).toBe("cannotRon");
    expect(henka?.changed).toEqual([]);
    expect(
      henka?.tenpai?.waits.find((wait) => wait.ron === undefined)?.agariHai,
    ).toBe(parseHais("1m")[0]);
    // ツモなら門前清自摸和が付くので、同じ手でも役の違いになる
    const tsumo = agari("234m456p66p678s777s", "4m", { isTsumo: true });
    expect(resolveMachiHenka(tsumo)).toMatchObject({ kind: "yaku" });
  });

  it("リーチと役なしのロン待ちが重なって聴牌形にできない手でも、解ける待ちは拾う", () => {
    expect(tenpaiErrorOf("23m456p66p678s777s", { riichi: RIICHI })).toBe(
      "riichiWithNoYakuRon",
    );
    const question = agari("234m456p66p678s777s", "4m", {
      isTsumo: true,
      riichi: RIICHI,
    });
    expect(summaryOf(question)).toMatchObject({
      kind: "yaku",
      changed: [{ agariHai: parseHais("1m")[0] }],
      hasTenpai: false,
    });
    // ロンでは、別の待ちが立直のみの和了になり採点できない。ロンできないとは言わない
    expect(
      resolveMachiHenka(agari("234m456p66p678s777s", "4m", { riichi: RIICHI })),
    ).toBeUndefined();
  });

  it("表示牌に取られて和了れない待ち（純カラ）は、違いに数えない", () => {
    const options = {
      doraMarkers: [HaiKind.ManZu1, HaiKind.ManZu1],
      riichi: { uraDoraMarkers: [HaiKind.ManZu1, HaiKind.ManZu1] },
    };
    expect(tenpaiErrorOf("23m456p678s234s88p", options)).toBe("karaWait");
    const question = agari("234m456p678s234s88p", "4m", options);
    expect(resolveMachiHenka(question)).toBeUndefined();
  });

  it("局面が欠けた問題では、ドラや裏ドラを補わずに undefined", () => {
    const question = agari("234m456p678s234s88p", "4m", { riichi: RIICHI });
    expect(resolveMachiHenka(question)).toBeDefined();
    expect(
      resolveMachiHenka({ ...question, doraMarkers: undefined }),
    ).toBeUndefined();
    expect(
      resolveMachiHenka({ ...question, uraDoraMarkers: undefined }),
    ).toBeUndefined();
  });

  it("三麻の問題では、四麻の採点で比べずに undefined", () => {
    // 23p の両面。四麻なら 4p は断么九・平和、1p は平和だけで役が変わる
    const yonma = agari("234p456p678s234s88p", "4p");
    expect(resolveMachiHenka(yonma)?.kind).toBe("yaku");
    const sanma = agari("234p456p678s234s88p", "4p", {
      ruleConfig: toSanmaRuleConfig(SANMA_RULES.tenhou),
      sanma: { rule: "tenhou", nukiPeiCount: 2 },
    });
    expect(resolveMachiHenka(sanma)).toBeUndefined();
  });

  it("採点に使ったルールで比べる", () => {
    const ruleConfig = { kiriageMangan: true };
    const question = agari("234m456p678s234s88p", "4m", { ruleConfig });
    expect(resolveMachiHenka(question)?.changed[0]?.ruleConfig).toEqual(
      ruleConfig,
    );
  });

  it("問題を変更しない", () => {
    const question = agari("234m456p678s234s88p", "4m");
    const copy = structuredClone(question);
    resolveMachiHenka(question);
    expect(question).toEqual(copy);
  });
});
