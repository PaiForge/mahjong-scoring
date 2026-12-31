import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import type { ScoreQuestion } from "@mahjong-scoring/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { agariArchiveRequestOf } from "../archive/archive-request";
import { createAgariScoreStore } from "./use-agari-score-store";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("和了形の点数計算のストアの採用通知", () => {
  it("問題を作れたら、ストアに入れた問題で 1 回だけ通知する", () => {
    const adopted: ScoreQuestion[] = [];
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      (question) => adopted.push(question),
    );

    store.getState().generateNewQuestion();

    const current = store.getState().currentQuestion;
    expect(current).toBeDefined();
    expect(adopted).toEqual([current]);
  });

  it("生成に失敗したら通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );
    // 100 翻以上の手は作れないので、必ずリトライを使い切る
    store.setState({ options: { ...store.getState().options, minHan: 100 } });

    store.getState().generateNewQuestion();

    expect(store.getState().generationFailed).toBe(true);
    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("setQuestion（設定画面へ戻る前のクリアを含む）では通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );
    store.getState().generateNewQuestion();
    const generated = store.getState().currentQuestion;
    onQuestionAdopted.mockClear();

    store.getState().setQuestion(undefined);
    store.getState().setQuestion(generated);

    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("applyPracticeQuery では通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );

    store.getState().applyPracticeQuery("variant=all", { includeFuro: false });

    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("通知が投げても問題はストアに入り、例外は外へ出ない", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      () => {
        throw new Error("boom");
      },
    );

    expect(() => store.getState().generateNewQuestion()).not.toThrow();

    expect(store.getState().currentQuestion).toBeDefined();
    expect(store.getState().generationFailed).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("通知を渡さなくても出題できる（既存の呼び出しは引数 1 つのまま）", () => {
    const store = createAgariScoreStore(() => DEFAULT_RULE_SETTINGS);

    store.getState().generateNewQuestion();

    expect(store.getState().currentQuestion).toBeDefined();
  });
});

describe("和了形の点数計算のストアの役の解答の通知", () => {
  const answer = { han: 1, fu: 30, score: { type: "ron", score: 1000 } };
  function answered(requireYaku: boolean, yakus: string[]) {
    const onYakuAnswered = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      undefined,
      onYakuAnswered,
    );
    store.getState().generateNewQuestion();
    const question = store.getState().currentQuestion;
    if (!question) throw new Error("Missing question");
    store.getState().submitAnswer(
      // 点数の値は通知に関係しない
      { ...answer, yakus } as never,
      {
        requireYaku,
        requireHanFu: false,
        exactHan: false,
        requireFuForMangan: false,
      },
    );
    return { onYakuAnswered, question };
  }

  it("役を答える設定の解答は、役ごとの結果を 1 回通知する", () => {
    const { onYakuAnswered, question } = answered(true, []);

    expect(onYakuAnswered).toHaveBeenCalledTimes(1);
    const [record] = onYakuAnswered.mock.calls[0] ?? [];
    // 何も選ばなければ、成立役（ドラを除く）がすべて見落としになる
    expect(record.correct).toEqual([]);
    expect(record.wrong).toEqual([]);
    expect(record.missed.length).toBeGreaterThan(0);
    expect(record.missed.length).toBeLessThanOrEqual(
      question.yakuDetails.length,
    );
  });

  it("点数だけを答える設定の解答と「わからない」では通知しない", () => {
    expect(answered(false, []).onYakuAnswered).not.toHaveBeenCalled();

    const onYakuAnswered = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      undefined,
      onYakuAnswered,
    );
    store.getState().generateNewQuestion();
    store.getState().revealAnswer();
    expect(onYakuAnswered).not.toHaveBeenCalled();
  });

  it("通知が投げても判定はストアに入り、例外は外へ出ない", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      undefined,
      () => {
        throw new Error("boom");
      },
    );
    store.getState().generateNewQuestion();

    expect(() =>
      store.getState().submitAnswer({ ...answer, yakus: [] } as never, {
        requireYaku: true,
        requireHanFu: false,
        exactHan: false,
        requireFuForMangan: false,
      }),
    ).not.toThrow();

    expect(store.getState().isAnswered).toBe(true);
    expect(store.getState().stats.total).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      "onYakuAnswered failed",
      expect.any(Error),
    );
  });
});

describe("和了形の点数計算のストアの三麻", () => {
  const mode = {
    requireYaku: true,
    requireHanFu: false,
    exactHan: false,
    requireFuForMangan: false,
  };

  it("三麻の出題条件なら三麻の問題を作って採用を通知し、役の解答は通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const onYakuAnswered = vi.fn();
    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
      onYakuAnswered,
    );
    store.getState().applyPracticeQuery("table=sanma-tenhou", {
      sanma: "tenhou",
    });

    store.getState().generateNewQuestion();
    const question = store.getState().currentQuestion;
    expect(question?.sanma?.rule).toBe("tenhou");
    // 端末のルール設定（連風牌 2 符）ではなく、三麻のルール（4 符）で採点する
    expect(question?.ruleConfig.doubleWindJantouFu).toBe(4);
    expect(question?.ruleConfig.tsumoPayment).toBe("sanmaTsumoZon");

    store.getState().submitAnswer({ han: 1, fu: 30, yakus: [] } as never, mode);
    expect(store.getState().isAnswered).toBe(true);
    expect(onQuestionAdopted).toHaveBeenCalledExactlyOnceWith(question);
    expect(onYakuAnswered).not.toHaveBeenCalled();
  });

  it("URL で受けた三麻の盤面は、出題条件に関わらず端末の三麻のルールで組み立てる", () => {
    const source = createAgariScoreStore(() => DEFAULT_RULE_SETTINGS);
    source.getState().applyPracticeQuery("", { sanma: "tenhou" });
    source.getState().generateNewQuestion();
    const original = source.getState().currentQuestion;
    if (original === undefined) throw new Error("問題を生成できなかった");

    const store = createAgariScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      undefined,
      undefined,
      () => "mahjongSoul",
    );
    store
      .getState()
      .applyPracticeQuery(
        "problem:abc",
        {},
        JSON.stringify(agariArchiveRequestOf(original)),
      );
    store.getState().generateNewQuestion();

    const question = store.getState().currentQuestion;
    expect(question?.sanma).toEqual({
      rule: "mahjongSoul",
      nukiPeiCount: original.sanma?.nukiPeiCount,
    });
    expect(question?.tehai).toEqual(original.tehai);
    // 端末の設定では採らないダブル役満を、雀魂のルールでは採る
    expect(question?.ruleConfig.suuankouTanki).toBe(true);
  });

  it("四麻に戻すと、次の問題は三麻の局面を持たない", () => {
    const store = createAgariScoreStore(() => DEFAULT_RULE_SETTINGS);
    store.getState().applyPracticeQuery("table=sanma-tenhou", {
      sanma: "tenhou",
    });
    store.getState().generateNewQuestion();
    store.getState().applyPracticeQuery("", { sanma: undefined });
    store.getState().generateNewQuestion();

    const question = store.getState().currentQuestion;
    expect(question).toBeDefined();
    expect(question && "sanma" in question).toBe(false);
  });
});
