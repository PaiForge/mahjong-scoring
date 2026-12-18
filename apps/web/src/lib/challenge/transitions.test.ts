import { describe, expect, it } from "vitest";
import {
  ANSWER_FEEDBACK_DURATION_MS,
  maxAnswersWithin,
} from "@mahjong-scoring/features/challenge/challenge-result-bounds";
import { practiceMenuByType } from "@mahjong-scoring/features/practice-menu-types";
import { rankRequiringMenu } from "@mahjong-scoring/features/ranks/registry";
import type {
  ChallengeQuestion,
  ChallengeState,
} from "@mahjong-scoring/features/challenge/types";

import {
  RESPONSE_GRACE_MS,
  answeredChallenge,
  canAnswerChallenge,
  canPauseChallenge,
  challengeElapsed,
  challengeRemainingMs,
  finishedChallengeTime,
  isChallengeTimeUp,
  isPlausibleFinish,
  pausedChallenge,
  resumedChallenge,
  startedChallenge,
} from "./transitions";

const MENU = "machi_fu";
const rules = practiceMenuByType(MENU);
const LIMIT_MS = rules.timeLimit * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const T0 = 1_000_000;
const question = { id: "q1" } as unknown as ChallengeQuestion;
const next = { id: "q2" } as unknown as ChallengeQuestion;

/** カウントダウンが明けた直後の状態 */
function running(overrides: Partial<ChallengeState> = {}): ChallengeState {
  return {
    ...startedChallenge(
      {
        menuType: MENU,
        variant: "default",
        settings: { renfonpaiAs4Fu: false },
        question,
      },
      T0,
    ),
    ...overrides,
  };
}
const START = T0 + 3000;

const EXAM = "mangan_exam";
const PASS_LINE = rankRequiringMenu(EXAM)?.requirement.minScore ?? Number.NaN;

/** 昇級試験の、カウントダウンが明けた直後の状態 */
function runningExam(overrides: Partial<ChallengeState> = {}): ChallengeState {
  return running({ menuType: EXAM, ...overrides });
}

describe("startedChallenge", () => {
  it("カウントダウンの間は時計も回答も止めておく", () => {
    const state = running();
    expect(challengeElapsed(state, START - 1)).toBe(0);
    expect(canAnswerChallenge(state, 0, START - 1)).toBe(false);
    expect(canAnswerChallenge(state, 0, START)).toBe(true);
  });
});

describe("canAnswerChallenge", () => {
  it("古い問題番号・停止中・ミス上限後は受け付けない", () => {
    expect(canAnswerChallenge(running(), 1, START)).toBe(false);
    expect(canAnswerChallenge(running({ paused: true }), 0, START)).toBe(false);
    expect(
      canAnswerChallenge(
        running({ incorrectAnswers: rules.mistakeLimit }),
        0,
        START,
      ),
    ).toBe(false);
  });

  it("昇級試験は合格点に届いたら受け付けない", () => {
    expect(
      canAnswerChallenge(runningExam({ score: PASS_LINE - 1 }), 0, START),
    ).toBe(true);
    expect(
      canAnswerChallenge(runningExam({ score: PASS_LINE }), 0, START),
    ).toBe(false);
  });

  it("試験でない練習は正解数で締め切らない", () => {
    expect(canAnswerChallenge(running({ score: 100 }), 0, START)).toBe(true);
  });

  it("制限時間ちょうどで締め切る", () => {
    expect(canAnswerChallenge(running(), 0, START + LIMIT_MS - 1)).toBe(true);
    expect(canAnswerChallenge(running(), 0, START + LIMIT_MS)).toBe(false);
  });

  it("作成から 24 時間を過ぎた行は受け付けない", () => {
    const state = running({ paused: true, elapsedMs: 0 });
    const resumed = pausedChallenge(state, false, T0 + DAY_MS - 1);
    expect(canAnswerChallenge(resumed, 0, T0 + DAY_MS - 1)).toBe(true);
    expect(canAnswerChallenge(resumed, 0, T0 + DAY_MS)).toBe(false);
  });
});

describe("answeredChallenge", () => {
  it("正誤を数え、次の問題へ進めて連打の間隔を空ける", () => {
    const correct = answeredChallenge(running(), true, next, START);
    expect(correct).toMatchObject({
      question: next,
      sequence: 1,
      score: 1,
      incorrectAnswers: 0,
    });
    expect(canAnswerChallenge(correct, 1, START + 799)).toBe(false);
    expect(canAnswerChallenge(correct, 1, START + 800)).toBe(true);

    const wrong = answeredChallenge(running(), false, next, START);
    expect(wrong).toMatchObject({ score: 0, incorrectAnswers: 1 });
  });

  it("受け取った時点の経過を畳み込み、応答の猶予が明けるまで時計を止める", () => {
    const receivedAt = START + 10_000;
    const state = answeredChallenge(running(), true, next, receivedAt);
    expect(state.elapsedMs).toBe(10_000);
    expect(challengeElapsed(state, receivedAt + RESPONSE_GRACE_MS)).toBe(
      10_000,
    );
    expect(challengeElapsed(state, receivedAt + RESPONSE_GRACE_MS + 500)).toBe(
      10_500,
    );
  });

  it("受け取ってから応答を組むまでの処理時間を数えない", () => {
    const receivedAt = START + 10_000;
    const respondedAt = receivedAt + 300;
    const state = answeredChallenge(
      running(),
      true,
      next,
      receivedAt,
      respondedAt,
    );
    expect(state.elapsedMs).toBe(10_000);
    expect(challengeElapsed(state, respondedAt + RESPONSE_GRACE_MS)).toBe(
      10_000,
    );
    expect(challengeElapsed(state, respondedAt + RESPONSE_GRACE_MS + 500)).toBe(
      10_500,
    );
    // 連打の間隔は受け取った時刻から数える（処理が遅くても次の受付は遅れない）
    expect(state.answerAfter).toBe(receivedAt + 800);
  });

  it("処理時間と猶予のぶん時間切れが遅れる", () => {
    const state = answeredChallenge(
      running(),
      true,
      next,
      START + 10_000,
      START + 10_300,
    );
    expect(isChallengeTimeUp(state, START + LIMIT_MS + 300)).toBe(false);
    expect(
      isChallengeTimeUp(state, START + LIMIT_MS + 300 + RESPONSE_GRACE_MS),
    ).toBe(true);
  });
});

describe("pausedChallenge", () => {
  it("停止中は時計を進めず、再開すると止めた所から数える", () => {
    const paused = pausedChallenge(running(), true, START + 10_000);
    expect(challengeElapsed(paused, START + 50_000)).toBe(10_000);

    const resumed = pausedChallenge(paused, false, START + 50_000);
    expect(challengeElapsed(resumed, START + 55_000)).toBe(15_000);
  });

  it("回答の直後に止めても、正誤表示の時間は競技時間に数える", () => {
    const answered = answeredChallenge(running(), true, next, START + 5000);
    // 猶予（時計の起点）より前に止める
    const paused = pausedChallenge(answered, true, START + 5000 + 10);
    expect(paused.elapsedMs).toBe(
      5000 + ANSWER_FEEDBACK_DURATION_MS - RESPONSE_GRACE_MS,
    );
    // 正誤表示の途中（起点の後）で止めても、数える合計は同じ
    const midway = pausedChallenge(answered, true, START + 5000 + 400);
    expect(midway.elapsedMs).toBe(paused.elapsedMs);
    // 数えた分は再開後に待たせない
    const resumed = pausedChallenge(paused, false, START + 60_000);
    expect(canAnswerChallenge(resumed, 1, START + 60_000)).toBe(true);
    expect(challengeElapsed(resumed, START + 60_000)).toBe(paused.elapsedMs);
  });

  it("正誤表示が明けた後の停止と、止め直し・再開では足さない", () => {
    const answered = answeredChallenge(running(), true, next, START + 5000);
    const later = pausedChallenge(answered, true, START + 7000);
    expect(later.elapsedMs).toBe(7000 - RESPONSE_GRACE_MS);
    const paused = pausedChallenge(answered, true, START + 5010);
    expect(pausedChallenge(paused, true, START + 5020).elapsedMs).toBe(
      paused.elapsedMs,
    );
    expect(pausedChallenge(paused, false, START + 5030).elapsedMs).toBe(
      paused.elapsedMs,
    );
  });

  it("カウントダウン中の停止では何も足さず、回答の受付も早めない", () => {
    const paused = pausedChallenge(running(), true, T0 + 1000);
    expect(paused.elapsedMs).toBe(0);
    const resumed = pausedChallenge(paused, false, T0 + 1500);
    expect(canAnswerChallenge(resumed, 0, T0 + 2000)).toBe(false);
  });

  it("回答 → すぐ停止 → 長く待つ → 再開 → 即答を繰り返しても、1 問あたりの正誤表示の時間は減らない", () => {
    let state = running();
    let now = START;
    const answers = 10;
    for (let i = 0; i < answers; i++) {
      expect(canAnswerChallenge(state, i, now)).toBe(true);
      state = answeredChallenge(state, true, next, now);
      state = pausedChallenge(state, true, now + 1);
      now += 5 * 60_000;
      state = pausedChallenge(state, false, now);
    }
    expect(challengeElapsed(state, now)).toBe(
      answers * (ANSWER_FEEDBACK_DURATION_MS - RESPONSE_GRACE_MS),
    );
  });

  it("出題直後に停止 → 長く考える → 再開しても、考えた問題には答えられない", () => {
    const paused = pausedChallenge(running(), true, START + 10);
    const now = START + 10 + 5 * 60_000;
    const resumed = resumedChallenge(paused, next, now);

    expect(resumed.question).toBe(next);
    expect(resumed.sequence).toBe(1);
    expect(resumed.paused).toBe(false);
    // 止めていた時間は数えない
    expect(challengeElapsed(resumed, now)).toBe(10);
    // 止める前の問題（番号 0）への回答は、いつ送っても受け付けない
    expect(canAnswerChallenge(resumed, 0, now + 1000)).toBe(false);
    expect(canAnswerChallenge(resumed, 1, now + 1000)).toBe(true);
  });

  it("再開の応答が届くまでの猶予の間は時計を進めず、回答も受け付けない", () => {
    const paused = pausedChallenge(running(), true, START + 1000);
    const now = START + 60_000;
    const resumed = resumedChallenge(paused, next, now);

    expect(canAnswerChallenge(resumed, 1, now + RESPONSE_GRACE_MS - 1)).toBe(
      false,
    );
    expect(challengeElapsed(resumed, now + RESPONSE_GRACE_MS)).toBe(1000);
    expect(challengeElapsed(resumed, now + RESPONSE_GRACE_MS + 500)).toBe(1500);
  });

  it("再開してすぐ止めるのを繰り返しても、時計は巻き戻らない", () => {
    let state = pausedChallenge(running(), true, START + 2000);
    let now = START + 2000;
    for (let i = 0; i < 20; i++) {
      now += 10;
      state = resumedChallenge(state, next, now);
      now += 10;
      state = pausedChallenge(state, true, now);
    }
    expect(state.sequence).toBe(20);
    expect(state.elapsedMs).toBe(2000);
  });

  it("時間切れと期限切れの後は動かさない", () => {
    expect(canPauseChallenge(running(), START + LIMIT_MS - 1)).toBe(true);
    expect(canPauseChallenge(running(), START + LIMIT_MS)).toBe(false);
    expect(canPauseChallenge(running({ paused: true }), T0 + DAY_MS)).toBe(
      false,
    );
  });
});

describe("finishedChallengeTime", () => {
  it("時間切れにもミス上限にも達していなければ確定しない", () => {
    expect(finishedChallengeTime(running(), START + LIMIT_MS - 1)).toBe(
      undefined,
    );
  });

  it("時間切れちょうどで確定し、所要時間は制限時間を上限にする", () => {
    expect(finishedChallengeTime(running(), START + LIMIT_MS)).toBe(
      rules.timeLimit,
    );
    expect(finishedChallengeTime(running(), START + LIMIT_MS * 2)).toBe(
      rules.timeLimit,
    );
  });

  it("ミス上限に達していれば時間内でも確定し、秒に丸める", () => {
    const state = running({ incorrectAnswers: rules.mistakeLimit });
    expect(finishedChallengeTime(state, START + 12_400)).toBe(12);
    expect(finishedChallengeTime(state, START + 12_500)).toBe(13);
  });

  it("昇級試験は合格点に届いていれば時間内でも確定する", () => {
    expect(
      finishedChallengeTime(
        runningExam({ score: PASS_LINE - 1 }),
        START + 9_000,
      ),
    ).toBe(undefined);
    expect(
      finishedChallengeTime(runningExam({ score: PASS_LINE }), START + 9_000),
    ).toBe(9);
  });

  it("作成から 24 時間を過ぎた行は確定しない", () => {
    const state = running({ incorrectAnswers: rules.mistakeLimit });
    expect(finishedChallengeTime(state, T0 + DAY_MS)).toBe(undefined);
  });
});

describe("isChallengeTimeUp / challengeRemainingMs", () => {
  it("残り時間が 0 になった瞬間を時間切れとする", () => {
    expect(challengeRemainingMs(running(), START + LIMIT_MS - 1)).toBe(1);
    expect(isChallengeTimeUp(running(), START + LIMIT_MS - 1)).toBe(false);
    expect(challengeRemainingMs(running(), START + LIMIT_MS)).toBe(0);
    expect(isChallengeTimeUp(running(), START + LIMIT_MS)).toBe(true);
  });
});

describe("isPlausibleFinish", () => {
  it("制限時間に回答しきれる数までは通す", () => {
    const most = maxAnswersWithin(rules.timeLimit);
    expect(
      isPlausibleFinish(running({ score: most - 1 }), rules.timeLimit),
    ).toBe(true);
    expect(
      isPlausibleFinish(
        running({ score: most - 1, incorrectAnswers: 1 }),
        rules.timeLimit,
      ),
    ).toBe(true);
  });

  it("時間内に回答しきれない回答数・ミス上限超えは通さない", () => {
    const most = maxAnswersWithin(rules.timeLimit);
    expect(
      isPlausibleFinish(running({ score: most + 1 }), rules.timeLimit),
    ).toBe(false);
    expect(
      isPlausibleFinish(
        running({ incorrectAnswers: rules.mistakeLimit + 1 }),
        rules.timeLimit,
      ),
    ).toBe(false);
  });

  it("昇級試験も同じ上限で見る", () => {
    const examRules = practiceMenuByType(EXAM);
    const most = maxAnswersWithin(examRules.timeLimit);
    expect(isPlausibleFinish(runningExam({ score: PASS_LINE }), 30)).toBe(true);
    expect(
      isPlausibleFinish(runningExam({ score: most + 1 }), examRules.timeLimit),
    ).toBe(false);
  });
});
