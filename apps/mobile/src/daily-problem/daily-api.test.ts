import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import type { DailyAnswerDetail } from "@mahjong-scoring/features/daily-problem/answer-detail";

import { callMobileApi, jsonResponse } from "../test/api-client-mock";

// api-client は React Native を読むので置き換える
vi.mock(
  "../auth/api-client",
  async () => await import("../test/api-client-mock"),
);

import {
  fetchDailyProblem,
  sendDailyProblemAnswer,
  subscribeDailyProblemAnswers,
} from "./daily-api";

/** 222m 456p 789s 234s 東東 を 3s の嵌張でツモ（東場・東家） */
const PAYLOAD = {
  hand: {
    closed: [1, 1, 1, 12, 13, 14, 19, 20, 21, 24, 25, 26, 27, 27],
    exposed: [],
  },
  agariHai: 20,
  isTsumo: true,
  jikaze: 27,
  bakaze: 27,
  doraMarkers: [30],
  riichi: null,
};

/** 四麻の `PAYLOAD` と同じ形を、三麻で使う牌だけで組んだ盤面（北を 1 枚抜いた東家） */
const SANMA_PAYLOAD = {
  hand: {
    closed: [0, 0, 0, 12, 13, 14, 19, 20, 21, 24, 25, 26, 27, 27],
    exposed: [],
  },
  agariHai: 20,
  isTsumo: true,
  jikaze: 27,
  bakaze: 27,
  doraMarkers: [31],
  riichi: null,
  sanma: { nukiPeiCount: 1 },
};

const YONMA_DAY = { day: "2026-11-17", tableFormat: "yonma" } as const;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchDailyProblem", () => {
  it("本人の名義で読み、盤面と自分の解答を返す", async () => {
    const body = {
      day: "2026-11-17",
      problem: { payload: PAYLOAD },
      answer: null,
    };
    callMobileApi.mockResolvedValue(jsonResponse(200, body));

    expect(await fetchDailyProblem("user-a", "yonma")).toEqual(body);
    expect(callMobileApi).toHaveBeenCalledWith("/api/mobile/v1/daily-problem", {
      asUser: "user-a",
    });
  });

  it("今日は問題が無い日も成功として返す", async () => {
    const body = { day: "2026-11-17", problem: null, answer: null };
    callMobileApi.mockResolvedValue(jsonResponse(200, body));

    expect(await fetchDailyProblem("user-a", "yonma")).toEqual(body);
  });

  it("三麻は三麻の問題を頼んで読む", async () => {
    const body = {
      day: "2026-11-17",
      problem: { payload: SANMA_PAYLOAD },
      answer: { isCorrect: true },
    };
    callMobileApi.mockResolvedValue(jsonResponse(200, body));

    expect(await fetchDailyProblem("user-a", "sanma")).toEqual(body);
    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/daily-problem?tableFormat=sanma",
      { asUser: "user-a" },
    );
  });

  it("三麻を頼んで四麻が返ったら（三麻を知らない版のサーバー）、今日は問題が無い", async () => {
    callMobileApi.mockResolvedValue(
      jsonResponse(200, {
        day: "2026-11-17",
        problem: { payload: PAYLOAD },
        answer: { isCorrect: true },
      }),
    );

    expect(await fetchDailyProblem("user-a", "sanma")).toEqual({
      day: "2026-11-17",
      problem: null,
      answer: null,
    });
  });

  it("盤面が壊れていれば unknown（問題なしと取り違えない）", async () => {
    callMobileApi.mockResolvedValue(
      jsonResponse(200, {
        day: "2026-11-17",
        problem: { payload: { hand: "broken" } },
        answer: null,
      }),
    );

    expect(await fetchDailyProblem("user-a", "yonma")).toEqual({
      error: "unknown",
    });
  });

  it("送れなかった理由はそのまま返す", async () => {
    callMobileApi.mockResolvedValue("network");

    expect(await fetchDailyProblem("user-a", "yonma")).toEqual({
      error: "network",
    });
  });
});

describe("sendDailyProblemAnswer", () => {
  it("日付と正誤を本人の名義で送り、記録後の解答を返す", async () => {
    callMobileApi.mockResolvedValue(
      jsonResponse(200, { answer: { isCorrect: false } }),
    );

    expect(
      await sendDailyProblemAnswer("user-a", YONMA_DAY, {
        isCorrect: false,
      }),
    ).toEqual({ value: { answer: { isCorrect: false } } });
    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/daily-problem/answer",
      {
        method: "POST",
        body: { day: "2026-11-17", isCorrect: false },
        asUser: "user-a",
      },
    );
  });

  it("三麻の解答は、三麻の問題への解答だと分かる本文で送る", async () => {
    callMobileApi.mockResolvedValue(
      jsonResponse(200, { answer: { isCorrect: true } }),
    );

    await sendDailyProblemAnswer(
      "user-a",
      { day: "2026-11-17", tableFormat: "sanma" },
      { isCorrect: true },
    );

    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/daily-problem/answer",
      {
        method: "POST",
        body: { day: "2026-11-17", tableFormat: "sanma", isCorrect: true },
        asUser: "user-a",
      },
    );
  });

  it("解答した瞬間の詳細を、作り直さずそのまま本文に載せる", async () => {
    callMobileApi.mockResolvedValue(
      jsonResponse(200, { answer: { isCorrect: true } }),
    );
    const detail: DailyAnswerDetail = {
      v: 1,
      outcome: "gaveUp",
      mode: {
        requireYaku: false,
        requireHanFu: false,
        exactHan: false,
        requireFuForMangan: false,
      },
      client: {
        scoringVersion: 1,
        build: "1.2.0",
        ruleSettings: DEFAULT_RULE_SETTINGS,
        scoreInput: "tiles",
        koTsumoInput: "combined",
      },
    };

    await sendDailyProblemAnswer("user-a", YONMA_DAY, {
      isCorrect: false,
      detail,
    });

    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/daily-problem/answer",
      {
        method: "POST",
        body: { day: "2026-11-17", isCorrect: false, detail },
        asUser: "user-a",
      },
    );
  });

  it.each(["unsupportedDetail", "invalidDetail"] as const)(
    "詳細を保存できなかった応答（422 %s）は、その理由を返す",
    async (error) => {
      callMobileApi.mockResolvedValue(jsonResponse(422, { error }));

      expect(
        await sendDailyProblemAnswer("user-a", YONMA_DAY, {
          isCorrect: true,
        }),
      ).toEqual({ error });
    },
  );

  it("日をまたいだ解答（409 staleDay）は staleDay", async () => {
    callMobileApi.mockResolvedValue(jsonResponse(409, { error: "staleDay" }));

    expect(
      await sendDailyProblemAnswer(
        "user-a",
        { ...YONMA_DAY, day: "2026-11-16" },
        { isCorrect: true },
      ),
    ).toEqual({
      error: "staleDay",
    });
  });

  it("サーバーの一時的な失敗（500）は serverError", async () => {
    callMobileApi.mockResolvedValue(jsonResponse(500, {}));

    expect(
      await sendDailyProblemAnswer("user-a", YONMA_DAY, { isCorrect: true }),
    ).toEqual({
      error: "serverError",
    });
  });
});

describe("subscribeDailyProblemAnswers", () => {
  it("成功した利用者だけを通知し、解除後は通知しない", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDailyProblemAnswers(listener);
    try {
      callMobileApi.mockResolvedValue(jsonResponse(500, {}));
      await sendDailyProblemAnswer("user-a", YONMA_DAY, {
        isCorrect: false,
      });
      expect(listener).not.toHaveBeenCalled();
      callMobileApi.mockResolvedValue(
        jsonResponse(200, { answer: { isCorrect: false } }),
      );
      await sendDailyProblemAnswer("user-a", YONMA_DAY, {
        isCorrect: false,
      });
      expect(listener).toHaveBeenCalledExactlyOnceWith("user-a");
      unsubscribe();
      callMobileApi.mockResolvedValue(
        jsonResponse(200, { answer: { isCorrect: true } }),
      );
      await sendDailyProblemAnswer("user-b", YONMA_DAY, { isCorrect: true });
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });
});
