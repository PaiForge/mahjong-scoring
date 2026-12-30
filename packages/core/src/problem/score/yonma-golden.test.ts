import { describe, expect, it } from "vitest";
import { mulberry32 } from "../../core/random";
import { ALL_YAKUMAN_RULES_ENABLED } from "../../rules/settings";
import { generateTenpaiScoreQuestion } from "../tenpai-score/generator";
import { generateScoreQuestion } from "./generator";
import type { QuestionGeneratorOptions } from "./types";

/**
 * 四麻の出題が変わらないことの固定
 *
 * 三麻は四麻と同じ生成・採点の経路に「省略すると今と同じ」引数を足して作る。
 * 足した引数が四麻の乱数を引く順・手牌・正解を動かしていないことを、seed を
 * 固定した出題のダイジェストで確かめる。和了形と、同じ部品（面子の生成・
 * 自風の選択・ドラ表示牌・問題の組み立て）を使う聴牌形を対象にする。
 *
 * ダイジェストは三麻のロジックを足す前（依存を riichi-mahjong 1.2.0 に上げた
 * 直後）の出力から取った。落ちたときは、四麻の出題を意図して変えたのでない
 * 限り、期待値を書き換えずに原因を直す。意図して変えたなら `SCORING_VERSION`
 * を上げる必要があるかを先に判断する。
 */

/** 四麻の出題条件の組（既定・七対子あり・門前のみ・ルール設定をすべて有効） */
const OPTION_SETS: readonly QuestionGeneratorOptions[] = [
  {},
  { includeChiitoi: true },
  { includeFuro: false, includeParent: false },
  {
    renfonpaiAs4Fu: true,
    kiriageMangan: true,
    yakumanRules: ALL_YAKUMAN_RULES_ENABLED,
  },
  {
    excludeRenfonpai: true,
    excludeKiriageBoundary: true,
    excludeYakumanRuleBoundary: true,
  },
];

const SEED_COUNT = 400;

/**
 * 出題の列を 1 つの値に畳む（cyrb53。53bit の非暗号ハッシュ）
 *
 * core は Node の型を持たない（アプリでも動くパッケージ）ので、`node:crypto` を
 * 使わずここで畳む。偶然の一致を見分けるだけなので強度は要らない。
 */
function digest(values: readonly unknown[]): string {
  const text = JSON.stringify(values.map((value) => value ?? null));
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${text.length}:${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}

function agariQuestions(): readonly unknown[] {
  return OPTION_SETS.flatMap((options) =>
    Array.from({ length: SEED_COUNT }, (_, index) =>
      generateScoreQuestion({ ...options, rng: mulberry32(index + 1) }),
    ),
  );
}

function tenpaiQuestions(): readonly unknown[] {
  return Array.from({ length: SEED_COUNT }, (_, index) =>
    generateTenpaiScoreQuestion({ rng: mulberry32(index + 1) }),
  );
}

describe("四麻の出題の固定", () => {
  it("和了形の点数計算の出題が変わらない", () => {
    expect(digest(agariQuestions())).toBe("1193761:e90690b3a3429");
  });

  it("聴牌形の点数計算の出題が変わらない", () => {
    expect(digest(tenpaiQuestions())).toBe("647396:7ed1f3234e6d");
  });

  it("四麻の支払いに三麻のキー（koPayerCount）と抜いた北が現れない", () => {
    const json = JSON.stringify([...agariQuestions(), ...tenpaiQuestions()]);
    expect(json).not.toContain("koPayerCount");
    expect(json).not.toContain("nukiPeiCount");
    expect(json).not.toContain("sanma");
  });

  it("固定する出題が十分な数ある（生成の失敗ばかりを比べていない）", () => {
    const generated = agariQuestions().filter((q) => q !== undefined);
    expect(generated.length).toBeGreaterThan(SEED_COUNT);
  });
});
