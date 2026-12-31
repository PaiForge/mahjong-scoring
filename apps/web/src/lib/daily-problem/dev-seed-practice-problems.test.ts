// @vitest-environment node
import { createHash } from "node:crypto";

import {
  agariArchiveRequest,
  archiveIdentityInput,
  parsePracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import { isDailyProblemEligible } from "@mahjong-scoring/features/daily-problem/eligibility";

import {
  SEED_DAILY_PROBLEMS,
  SEED_SANMA_DAILY_PROBLEMS,
} from "../../../scripts/dev-seed/practice-problems";

describe.each([
  ["四麻", SEED_DAILY_PROBLEMS, 1],
  ["三麻", SEED_SANMA_DAILY_PROBLEMS, 2],
] as const)("開発用シードの保存問題（%s）", (_format, seeds, schemaVersion) => {
  it.each(seeds.map((seed, index) => [index, seed] as const))(
    "%i 番目の盤面は保存の検証を通り、正規化済みの形で、本日の問題に出せる（ローカルで本日の問題が出る）",
    (_, { payload }) => {
      // 投入する行の版（`seedPracticeProblems`）と、盤面から決まる版が同じ
      expect(agariArchiveRequest(payload).schemaVersion).toBe(schemaVersion);
      const parsed = parsePracticeProblemArchiveRequest(
        agariArchiveRequest(payload),
      );
      expect(parsed.isOk() && parsed.value.payload).toEqual(payload);
      expect(isDailyProblemEligible(payload)).toBe(true);
    },
  );

  it.each(seeds.map((seed, index) => [index, seed] as const))(
    "%i 番目の content_hash は本番の保存と同じ計算（同一性の入力の SHA-256）に一致する",
    (_, { contentHash, payload }) => {
      const identity = archiveIdentityInput(agariArchiveRequest(payload));
      expect(createHash("sha256").update(identity, "utf8").digest("hex")).toBe(
        contentHash,
      );
    },
  );

  it("10 日前後は毎日別の問題を出せる数があり、盤面が重ならない", () => {
    expect(seeds.length).toBeGreaterThanOrEqual(10);
    expect(new Set(seeds.map((seed) => seed.contentHash)).size).toBe(
      seeds.length,
    );
  });
});
