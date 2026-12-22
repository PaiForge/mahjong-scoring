// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  generateYakuNonExample,
  mulberry32,
  type ContrastYakuId,
} from "@mahjong-scoring/core";
import { IntlWrapper } from "../test/intl-wrapper";
import { useYakuContrastNote } from "./use-yaku-contrast-note";
import type { PracticeTopic } from "./yaku-practice";

function nonExample(yaku: ContrastYakuId) {
  const question = generateYakuNonExample(yaku, {
    ruleConfig: {},
    rng: mulberry32(1),
  });
  if (!question) throw new Error("generation failed");
  return question;
}
const note = (topic: PracticeTopic, yaku: ContrastYakuId) =>
  renderHook(() => useYakuContrastNote(topic, nonExample(yaku)), {
    wrapper: IntlWrapper,
  }).result.current;

it("付かない手には、付かないことと、付く和了牌と、役の条件を返す", () => {
  const result = note({ kind: "yaku", name: "断么九" }, "Tanyao");
  expect(result?.holds).toBe(false);
  expect(result?.headline).toBe("この手は断么九が付きません。");
  expect(result?.otherWaits).toMatch(/^.+で和了れば付きます。$/);
  expect(result?.condition).toBe(
    "断么九は、么九牌（1・9・字牌）を1枚も使わない手に付きます。",
  );
});

it("待ちで有無が変わらない手には、和了牌の行を出さない", () => {
  // 一気通貫の題材に、一気通貫と関係の無い手（断么九の非成立例）
  const result = note({ kind: "yaku", name: "一気通貫" }, "Tanyao");
  expect(result?.headline).toBe("この手は一気通貫が付きません。");
  expect(result?.otherWaits).toBeUndefined();
});

it("対照役でない題材と、未回答（出題を渡さない）には返さない", () => {
  expect(note({ kind: "yaku", name: "対々和" }, "Tanyao")).toBeUndefined();
  expect(note({ kind: "fu", fu: 30 }, "Tanyao")).toBeUndefined();
  expect(
    renderHook(
      () => useYakuContrastNote({ kind: "yaku", name: "断么九" }, undefined),
      { wrapper: IntlWrapper },
    ).result.current,
  ).toBeUndefined();
});
