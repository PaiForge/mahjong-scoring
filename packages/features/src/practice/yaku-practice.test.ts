import { describe, it, expect } from "vitest";
import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "../problem-facets/test-fixtures";
import {
  practiceCandidates,
  practiceYakuIds,
  questionIdentity,
} from "./yaku-practice";

describe("役別の出題", () => {
  const row = agariInput(suuankouTankiAgariPayload());
  it("早見表の見出しから保存IDを解決する", () => {
    expect(practiceYakuIds("断么九")).toEqual(["Tanyao"]);
    expect(practiceYakuIds("役牌")).toContain("Haku");
    expect(practiceYakuIds("ドラ")).toEqual([]);
  });
  it("不正な盤面、異なる役、元問、重複を除く", () => {
    const candidates = (name: string, exclude: string[] = []) =>
      practiceCandidates(
        [null, row, row],
        practiceYakuIds(name),
        DEFAULT_RULE_SETTINGS,
        exclude,
      );
    expect(candidates("平和")).toHaveLength(0);
    const questions = candidates("四暗刻");
    expect(questions).toHaveLength(1);
    expect(candidates("四暗刻", questions.map(questionIdentity))).toHaveLength(
      0,
    );
  });
});
