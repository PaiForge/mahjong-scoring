import type { JudgementResult, ScoreQuestion } from "@mahjong-scoring/core";
import { ScoreLevel } from "@mahjong-scoring/core/core/constants";
import { describe, expect, it } from "vitest";

import { buildScoreResultValueRows } from "./score-result-rows";

/** 辞書の代わり。載っていないキーはキーのまま返す */
const dictionary =
  (entries: Readonly<Record<string, string>>) => (key: string) =>
    entries[key] ?? key;

const OPTIONS = {
  t: dictionary({
    "form.options.hanSuffix": "翻",
    "form.options.fuSuffix": "符",
    "form.options.mangan": "満貫",
    "form.options.all": "オール",
    "result.pointSuffix": "点",
  }),
  // 区分名は今の言語の辞書から引く（英語の辞書の例）
  tScoreTable: dictionary({ mangan: "Mangan" }),
  exactHan: true,
  allowDoubleYakuman: false,
};

/** 3翻40符 5200点（ロン） */
const ANSWER: ScoreQuestion["answer"] = {
  han: 3,
  fu: 40,
  scoreLevel: ScoreLevel.Normal,
  payment: { type: "ron", amount: 5200 },
} as ScoreQuestion["answer"];

const RESULT: JudgementResult = {
  isCorrect: false,
  isHanCorrect: true,
  isFuCorrect: false,
  isScoreCorrect: false,
  isYakuCorrect: true,
};

const JUDGED = {
  answer: { han: 3, fu: 30, score: 3900, yakus: [] },
  result: RESULT,
};

const UNANSWERED = { kind: "unanswered" };

describe("buildScoreResultValueRows", () => {
  it("翻数・符・点数の回答に値と正誤を、正解に単位付きの値を置く", () => {
    const rows = buildScoreResultValueRows(
      { judged: JUDGED, judgedHanFu: JUDGED, showsFu: true },
      ANSWER,
      OPTIONS,
    );
    expect(rows).toEqual({
      han: {
        answer: { kind: "judged", value: "3翻", isCorrect: true },
        correct: "3翻",
        correctNote: undefined,
      },
      fu: {
        answer: { kind: "judged", value: "30符", isCorrect: false },
        correct: "40符",
      },
      score: {
        answer: { kind: "judged", value: "3900点", isCorrect: false },
        correct: "5200点",
      },
    });
  });

  it("「わからない」での開示（回答なし）はすべて未回答の印", () => {
    const rows = buildScoreResultValueRows(
      { judged: undefined, judgedHanFu: undefined, showsFu: true },
      ANSWER,
      OPTIONS,
    );
    expect([rows.han.answer, rows.fu?.answer, rows.score.answer]).toEqual([
      UNANSWERED,
      UNANSWERED,
      UNANSWERED,
    ]);
  });

  it("翻数と符を答えさせない設定では、点数だけが判定付きで翻数と符は未回答の印", () => {
    const rows = buildScoreResultValueRows(
      { judged: JUDGED, judgedHanFu: undefined, showsFu: true },
      ANSWER,
      OPTIONS,
    );
    expect(rows.han.answer).toEqual(UNANSWERED);
    expect(rows.fu?.answer).toEqual(UNANSWERED);
    expect(rows.score.answer.kind).toBe("judged");
  });

  it("翻数で答えなかった回答の一言（役なし）は翻数の行に不正解として置く", () => {
    const rows = buildScoreResultValueRows(
      { judged: undefined, judgedHanFu: undefined, showsFu: true },
      ANSWER,
      { ...OPTIONS, answerSummary: "役なし" },
    );
    expect(rows.han.answer).toEqual({
      kind: "judged",
      value: "役なし",
      isCorrect: false,
    });
  });

  it("答えていない翻数・符は「-」で出す", () => {
    const judged = {
      answer: { han: undefined, fu: undefined, score: 3900, yakus: [] },
      result: RESULT,
    };
    const rows = buildScoreResultValueRows(
      { judged, judgedHanFu: judged, showsFu: true },
      ANSWER,
      OPTIONS,
    );
    expect(rows.han.answer).toMatchObject({ value: "-" });
    expect(rows.fu?.answer).toMatchObject({ value: "-符" });
  });

  it("符を出さない（満貫以上で符を答えさせない）ときは符の行が無い", () => {
    const rows = buildScoreResultValueRows(
      { judged: JUDGED, judgedHanFu: JUDGED, showsFu: false },
      ANSWER,
      OPTIONS,
    );
    expect(rows.fu).toBeUndefined();
  });

  describe("正解の翻数の区分名", () => {
    const MANGAN: ScoreQuestion["answer"] = {
      ...ANSWER,
      han: 5,
      scoreLevel: ScoreLevel.Mangan,
      payment: { type: "ron", amount: 8000 },
    } as ScoreQuestion["answer"];

    it("翻数を数で答える設定の満貫以上は、区分名を今の言語の辞書で引いて添える", () => {
      const rows = buildScoreResultValueRows(
        { judged: undefined, judgedHanFu: undefined, showsFu: false },
        MANGAN,
        OPTIONS,
      );
      expect(rows.han).toMatchObject({ correct: "5翻", correctNote: "Mangan" });
    });

    it("区分で答える設定では翻数そのものが区分名なので添えない", () => {
      const rows = buildScoreResultValueRows(
        { judged: undefined, judgedHanFu: undefined, showsFu: false },
        MANGAN,
        { ...OPTIONS, exactHan: false },
      );
      expect(rows.han).toMatchObject({
        correct: "満貫",
        correctNote: undefined,
      });
    });

    it("満貫未満には添えない", () => {
      const rows = buildScoreResultValueRows(
        { judged: undefined, judgedHanFu: undefined, showsFu: true },
        ANSWER,
        OPTIONS,
      );
      expect(rows.han.correctNote).toBeUndefined();
    });
  });

  it("正解の点数は支払いの形で書く（子のツモは「子/親」、親のツモは「オール」）", () => {
    const view = { judged: undefined, judgedHanFu: undefined, showsFu: true };
    const koTsumo = buildScoreResultValueRows(
      view,
      {
        ...ANSWER,
        payment: { type: "koTsumo", amount: [1300, 2600] },
      } as ScoreQuestion["answer"],
      OPTIONS,
    );
    const oyaTsumo = buildScoreResultValueRows(
      view,
      {
        ...ANSWER,
        payment: { type: "oyaTsumo", amount: 2600 },
      } as ScoreQuestion["answer"],
      OPTIONS,
    );
    expect(koTsumo.score.correct).toBe("1300/2600");
    expect(oyaTsumo.score.correct).toBe("2600オール");
  });
});
