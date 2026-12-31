import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_RULE_SETTINGS,
  HaiKind,
  detectAgariTehaiPatterns,
  generateValidScoreQuestion,
  mulberry32,
  parseHais,
  parseTehai,
  rebuildAgariQuestion,
  rebuildTenpaiQuestion,
  toAgariProblemPayload,
  type AgariProblemPayload,
} from "@mahjong-scoring/core";
import {
  agariArchiveRequestOf,
  tenpaiArchiveRequestOf,
} from "./archive/archive-request";
import {
  relatedPracticeFromAgari,
  relatedPracticeFromTenpai,
  readRelatedProblem,
  rebuildRelatedProblem,
} from "./related-practice";
import { createAgariScoreStore } from "./score/use-agari-score-store";
import { createTenpaiScoreStore } from "./tenpai-score/use-tenpai-score-store";

function agari(mpsz = "23444m567p678s234s", winning = "4m", isTsumo = false) {
  const hand = parseTehai(mpsz)!;
  const payload: AgariProblemPayload = {
    hand: { closed: [...hand.closed], exposed: [] },
    agariHai: parseHais(winning)[0],
    isTsumo,
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [HaiKind.PinZu9],
    riichi: { uraDoraMarkers: [HaiKind.ManZu9] },
  };
  return rebuildAgariQuestion(payload, {})._unsafeUnwrap();
}
const linkedValue = (href: string) =>
  new URL(href, "https://example.test").searchParams.get("problem")!;

describe("解説から関連問題へ", () => {
  it("同じ13枚・局面を保ち、元と異なる和了牌だけを同じ和了方法で出す", () => {
    const source = agari();
    const original = structuredClone(source);
    const related = relatedPracticeFromAgari(source);
    expect(related.agari.length).toBeGreaterThan(0);
    expect(related.tenpaiHref).toBeDefined();
    const tenpai = rebuildRelatedProblem(
      linkedValue(related.tenpaiHref!),
      "tenpai-score",
      DEFAULT_RULE_SETTINGS,
    )!;
    expect(tenpai.tehai.closed).toHaveLength(13);
    for (const entry of related.agari) {
      expect(entry.question.agariHai).not.toBe(source.agariHai);
      expect(entry.question.isTsumo).toBe(source.isTsumo);
      expect(entry.question.doraMarkers).toEqual(source.doraMarkers);
      expect(entry.question.uraDoraMarkers).toEqual(source.uraDoraMarkers);
      expect(entry.question.isRiichi).toBe(true);
      expect(entry.question.jikaze).toBe(source.jikaze);
      expect(entry.question.bakaze).toBe(source.bakaze);
      const closed = [...entry.question.tehai.closed];
      closed.splice(closed.indexOf(entry.question.agariHai), 1);
      expect(closed).toEqual(tenpai.tehai.closed);
      expect(
        rebuildRelatedProblem(
          linkedValue(entry.href),
          "agari-score",
          DEFAULT_RULE_SETTINGS,
        )?.answer,
      ).toEqual(entry.question.answer);
      expect(linkedValue(entry.href)).not.toContain('"answer"');
    }
    expect(source).toEqual(original);
  });

  it("リンクは盤面だけを持ち、答え方を固定するクエリを載せない（保存した設定に従う）", () => {
    const related = relatedPracticeFromAgari(agari());
    const hrefs = [
      related.tenpaiHref!,
      ...related.agari.map(({ href }) => href),
    ];
    expect(hrefs.length).toBeGreaterThan(1);
    for (const href of hrefs) {
      const params = new URL(href, "https://example.test").searchParams;
      expect([...params.keys()]).toEqual(["problem"]);
      for (const key of ["han_fu", "exact_han", "fu_mangan"]) {
        expect(params.has(key)).toBe(false);
      }
    }
  });

  it("単騎のみ・局面不足の問題から架空の関連問題を作らない", () => {
    expect(
      relatedPracticeFromAgari(agari("123m456p789s11122z", "2z", true)),
    ).toEqual({ agari: [] });
    expect(
      relatedPracticeFromAgari({ ...agari(), doraMarkers: undefined }),
    ).toEqual({ agari: [] });
    expect(
      relatedPracticeFromAgari({ ...agari(), uraDoraMarkers: undefined }),
    ).toEqual({ agari: [] });
  });

  it("副露と役なしロンを保ち、片和了りのロンを和了形の選択肢にしない", () => {
    const base = toAgariProblemPayload(agari());
    const waiting = rebuildTenpaiQuestion(
      {
        ...base,
        hand: {
          closed: [...parseTehai("111m222p33s55z")!.closed],
          exposed: [
            {
              type: "chi",
              hais: [...parseHais("678s")],
              nakiHai: parseHais("6s")[0],
            },
          ],
        },
        riichi: null,
      },
      {},
    )._unsafeUnwrap();
    const links = relatedPracticeFromTenpai(waiting).agari;
    expect(links).toHaveLength(3);
    expect(
      links.some(
        ({ question }) =>
          question.agariHai === parseHais("3s")[0] && !question.isTsumo,
      ),
    ).toBe(false);
    expect(
      links.every(({ question }) => question.tehai.exposed.length === 1),
    ).toBe(true);
  });

  it("壊れたJSON・過大入力・別種別・5枚の牌・未対応版を拒む", () => {
    const request = agariArchiveRequestOf(agari());
    for (const value of [
      "",
      "{",
      "x".repeat(4097),
      JSON.stringify({ ...request, schemaVersion: 99 }),
      JSON.stringify({
        ...request,
        payload: {
          ...request.payload,
          hand: { closed: Array(14).fill(0), exposed: [] },
        },
      }),
    ]) {
      expect(readRelatedProblem(value, "agari-score")).toBeUndefined();
    }
    expect(
      readRelatedProblem(JSON.stringify(request), "tenpai-score"),
    ).toBeUndefined();
  });
});

describe("関連問題の採用と保存通知", () => {
  it("和了形は回数確認前には採用せず、最初の1問だけ復元して保存する", () => {
    const source = agari();
    const value = JSON.stringify(agariArchiveRequestOf(source));
    const adopted = vi.fn();
    const store = createAgariScoreStore(() => DEFAULT_RULE_SETTINGS, adopted);
    store.getState().applyPracticeQuery(`problem=${value}`, {}, value);
    expect(store.getState().currentQuestion).toBeUndefined();
    expect(adopted).not.toHaveBeenCalled();
    store.getState().generateNewQuestion();
    expect(store.getState().currentQuestion?.answer).toEqual(source.answer);
    expect(toAgariProblemPayload(store.getState().currentQuestion!)).toEqual(
      toAgariProblemPayload(source),
    );
    expect(adopted).toHaveBeenCalledExactlyOnceWith(
      store.getState().currentQuestion,
    );
    expect(store.getState().pendingRelatedProblem).toBeUndefined();
    store.getState().revealAnswer();
    store.getState().generateNewQuestion();
    expect(store.getState().isAnswered).toBe(false);
    expect(adopted).toHaveBeenCalledTimes(2);
    expect(store.getState().currentQuestion).not.toEqual(source);
  });

  it("聴牌形も最初の1問を復元し、待ち・回答・統計を初期化して保存する", () => {
    const href = relatedPracticeFromAgari(agari()).tenpaiHref!;
    const value = linkedValue(href);
    const expected = rebuildRelatedProblem(
      value,
      "tenpai-score",
      DEFAULT_RULE_SETTINGS,
    )!;
    const adopted = vi.fn();
    const store = createTenpaiScoreStore(() => DEFAULT_RULE_SETTINGS, adopted);
    store.getState().applyPracticeQuery("related", {}, value);
    expect(adopted).not.toHaveBeenCalled();
    store.getState().generateNewQuestion();
    expect(store.getState().currentQuestion).toEqual(expected);
    expect(store.getState().phase).toBe("machi");
    expect(store.getState().cellAnswers).toEqual({});
    expect(adopted).toHaveBeenCalledExactlyOnceWith(expected);
    expect(tenpaiArchiveRequestOf(expected)).toEqual(JSON.parse(value));
    store.getState().revealAnswer();
    store.getState().generateNewQuestion();
    expect(store.getState().phase).toBe("machi");
    expect(adopted).toHaveBeenCalledTimes(2);
  });

  it("不正な関連問題をランダム問題にすり替えず、保存もせず失敗を表示する", () => {
    for (const store of [
      createAgariScoreStore(() => DEFAULT_RULE_SETTINGS, vi.fn()),
      createTenpaiScoreStore(() => DEFAULT_RULE_SETTINGS, vi.fn()),
    ]) {
      store.getState().applyPracticeQuery("invalid", {}, "{}");
      store.getState().generateNewQuestion();
      expect(store.getState().currentQuestion).toBeUndefined();
      expect(store.getState().generationFailed).toBe(true);
      expect(store.getState().pendingRelatedProblem).toBeUndefined();
    }
  });

  it("設定を変えたら待機中の関連問題を破棄する", () => {
    const store = createAgariScoreStore(() => DEFAULT_RULE_SETTINGS);
    store
      .getState()
      .applyPracticeQuery(
        "related",
        {},
        JSON.stringify(agariArchiveRequestOf(agari())),
      );
    store.getState().applyPracticeQuery("normal", {});
    expect(store.getState().pendingRelatedProblem).toBeUndefined();
  });
});

describe("別の待ちで変わる手の関連問題", () => {
  it("符が同じでも、役と翻数が変わる待ちを出す", () => {
    // 3456s のノベタン。3s は断么九だけ、6s なら三色も付く（どちらも 40 符）
    const source = rebuildAgariQuestion(
      {
        ...toAgariProblemPayload(agari("345m567m345p33456s", "3s")),
        riichi: null,
      },
      {},
    )._unsafeUnwrap();
    const related = relatedPracticeFromAgari(source);
    expect(related.agari.map(({ question }) => question.agariHai)).toEqual(
      parseHais("6s"),
    );
    expect(related.agari[0]?.question.answer.fu).toBe(source.answer.fu);
    expect(related.agari[0]?.question.answer.han).toBe(source.answer.han + 2);
    expect(related.tenpaiHref).toBeDefined();
  });

  it("聴牌形の問題にできない手でも、解ける待ちのカードは出す", () => {
    // 1m のロンは立直のみで聴牌形の採点の対象外。ツモなら 1m も解ける
    const related = relatedPracticeFromAgari(
      agari("234m456p66p678s777s", "4m", true),
    );
    expect(related.agari.map(({ question }) => question.agariHai)).toEqual(
      parseHais("1m"),
    );
    expect(related.tenpaiHref).toBeUndefined();
  });

  it("注意書きの入口と関連問題は、必ず同じ問題に付く", () => {
    const rng = mulberry32(20261230);
    const seen = { changed: 0, unchanged: 0 };
    for (let i = 0; i < 150; i++) {
      const question = generateValidScoreQuestion({ rng });
      if (!question) continue;
      const hasNote = detectAgariTehaiPatterns(question).some(
        ({ key }) => key === "machi-henka",
      );
      const related = relatedPracticeFromAgari(question);
      expect(related.agari.length > 0 || related.tenpaiHref !== undefined).toBe(
        hasNote,
      );
      for (const { question: other } of related.agari) {
        expect(
          JSON.stringify([
            other.yakuDetails,
            other.answer.han,
            other.answer.fu,
          ]),
        ).not.toBe(
          JSON.stringify([
            question.yakuDetails,
            question.answer.han,
            question.answer.fu,
          ]),
        );
      }
      seen[hasNote ? "changed" : "unchanged"]++;
    }
    // 比較が空振りしていないこと
    expect(seen.changed).toBeGreaterThan(20);
    expect(seen.unchanged).toBeGreaterThan(20);
  });
});

describe("平和にならない順子手の関連問題", () => {
  const tsumoWithoutRiichi = {
    hand: {
      closed: [...parseTehai("11123m456p678s234s")!.closed],
      exposed: [],
    },
    agariHai: parseHais("3m")[0],
    isTsumo: true,
    riichi: null,
  } satisfies Partial<AgariProblemPayload>;

  it("役牌の雀頭で別の待ちも同じ符なら、関連問題を出さない", () => {
    // 白の雀頭 + 23s の両面（役は一盃口）。1s でも 4s でも 40 符のまま
    const source = agari("112233m456p234s55z", "4s");
    expect(source.answer.fu).toBe(40);
    expect(relatedPracticeFromAgari(source)).toEqual({ agari: [] });
  });

  it("待ちが 1 種の嵌張は、待ちをまとめて解く問題も出さない", () => {
    // 46p の嵌張（役は断么九）
    expect(
      relatedPracticeFromAgari(agari("234m456p678s234s88p", "5p", true)),
    ).toEqual({ agari: [] });
  });

  it("別の待ちで符が変わるときは、その待ちと待ちをまとめて解く問題を出す", () => {
    // 1112m の 3m ツモは辺張の順子手で 30 符、2m ツモは一萬の暗刻ができて 40 符
    // 役は門前清自摸和だけ。役なしのロン待ちとリーチは重ねられないのでリーチしない
    const source = rebuildAgariQuestion(
      { ...toAgariProblemPayload(agari()), ...tsumoWithoutRiichi },
      {},
    )._unsafeUnwrap();
    const related = relatedPracticeFromAgari(source);
    expect(related.agari.map(({ question }) => question.agariHai)).toEqual(
      parseHais("2m"),
    );
    expect(source.answer.fu).toBe(30);
    expect(related.agari[0]?.question.answer.fu).toBe(40);
    expect(related.tenpaiHref).toBeDefined();
  });
});
