import {
  archiveIdentityInput,
  extractScoreFacts,
  isScoreYakuId,
  parsePracticeProblemArchiveRequest,
  rebuildAgariQuestion,
  SCORE_YAKU_NAME_MAP,
  type RuleSettings,
  type ScoreQuestion,
  type ScoreYakuId,
} from "@mahjong-scoring/core";
import { ruleConfigOfSettings } from "../daily-problem/question";
import { resolveYakuCheatsheetName } from "../yaku/examples";
import { agariArchiveRequestOf } from "./archive/archive-request";

/**
 * 1 回の役の練習で出題済みとして持てる問題の数の上限
 *
 * 出題済みの同一性は次の問題を取る要求（`POST /api/yaku-practice`）の `excluded`
 * に載せる。サーバーはこの数までしか受け取らないので、クライアントはここで
 * 練習を打ち切る。片方だけ下げると、要求が検証で弾かれるようになる。
 */
export const YAKU_PRACTICE_SEEN_LIMIT = 100;

/** 役牌は早見表の一項目に複数の保存IDが対応する。翻訳後の表示名には依存しない。 */
export function practiceYakuIds(name: string): ScoreYakuId[] {
  return Object.keys(SCORE_YAKU_NAME_MAP)
    .filter(isScoreYakuId)
    .filter(
      (id) =>
        resolveYakuCheatsheetName(SCORE_YAKU_NAME_MAP[id]) === name ||
        (name === "役牌" && (id === "Bakaze" || id === "Jikaze")),
    );
}

export function questionIdentity(question: ScoreQuestion) {
  return archiveIdentityInput(agariArchiveRequestOf(question));
}

/** 属性は標準ルールの索引なので、端末のルールで再採点して対象役を確かめる。
 * 保存完了前の元問も除けるように、DBの行IDではなく保存時の同一性を使う。 */
export function practiceCandidates(
  rows: unknown,
  ids: readonly ScoreYakuId[],
  rules: RuleSettings,
  excluded: readonly string[],
) {
  if (!Array.isArray(rows)) throw new Error("Invalid practice response");
  const seen = new Set(excluded);
  const questions: ScoreQuestion[] = [];
  for (const row of rows) {
    const parsed = parsePracticeProblemArchiveRequest(row);
    if (parsed.isErr() || parsed.value.kind !== "agari-score") continue;
    const key = archiveIdentityInput(parsed.value);
    if (seen.has(key)) continue;
    const result = rebuildAgariQuestion(
      parsed.value.payload,
      ruleConfigOfSettings(rules),
    );
    if (
      result.isErr() ||
      !extractScoreFacts(result.value)?.answer.yaku.some(({ id }) =>
        ids.includes(id),
      )
    )
      continue;
    seen.add(key);
    questions.push(result.value);
    if (questions.length === 3) break;
  }
  return questions;
}

export async function loadPracticeQuestions(
  site: string,
  name: string,
  rules: RuleSettings,
  excluded: readonly string[],
) {
  const ids = practiceYakuIds(name);
  if (!ids.length) return [];
  const response = await fetch(site + "/api/yaku-practice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, excluded }),
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Practice unavailable");
  return practiceCandidates(await response.json(), ids, rules, excluded);
}
