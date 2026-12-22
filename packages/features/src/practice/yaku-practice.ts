import {
  archiveIdentityInput,
  extractScoreFacts,
  FU_VALUES,
  isScoreYakuId,
  parsePracticeProblemArchiveRequest,
  rebuildAgariQuestion,
  SCORE_YAKU_NAME_MAP,
  type MachiType,
  type RuleSettings,
  type ScoreFacts,
  type ScoreQuestion,
  type ScoreYakuId,
} from "@mahjong-scoring/core";
import { ScoreLevel } from "@mahjong-scoring/core/core/constants";
import {
  MACHI_TYPES,
  calculateMachiFu,
} from "@mahjong-scoring/core/score/machi-fu";
import { ruleConfigOfSettings } from "../daily-problem/question";
import { resolveYakuCheatsheetName } from "../yaku/examples";
import { yakuLabel } from "../yaku/yaku-labels";
import { agariArchiveRequestOf } from "./archive/archive-request";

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

/**
 * 解説から復習する題材
 * 復習題材
 *
 * 役は早見表の項目名、符は合計符、待ちは採用された解釈の待ちの形。
 *
 * @design 符は合計符だけを題材にする
 * 保存問題の属性が持つのは合計符で、個々の加符（暗刻の 8 符・嵌張の 2 符など）は
 * 持たない。加符のうち待ちの符は待ちの形の題材で引ける。面子・雀頭の加符から引く題材は
 * 属性に項目を足すまで作らない（合計符で代用すると、別の理由で同じ合計になった手が混ざる）。
 */
export type PracticeTopic =
  | { readonly kind: "yaku"; readonly name: string }
  | { readonly kind: "fu"; readonly fu: number }
  | { readonly kind: "machi"; readonly machi: MachiType };

/** {@link fuBreakdownPracticeTopics} が出題から読む項目（`ScoreQuestion` はそのまま渡せる） */
export type FuBreakdownPracticeQuestion = Pick<ScoreQuestion, "machiType"> & {
  readonly answer: Pick<ScoreQuestion["answer"], "fu" | "scoreLevel">;
};

/**
 * 符の内訳から復習できる題材（合計符、待ちの形の順）
 * 符内訳の復習題材
 *
 * 合計符は満貫未満の和了だけ（{@link practiceQueryMatches} と同じ理由）。待ちの形は
 * 符が付く待ち（嵌張・辺張・単騎）だけ — 符の内訳に行が出る待ちで、内訳を読んで
 * 間違いに気づく要素に絞る。待ちの形を持たない和了（七対子・国士無双、待ちの形を
 * 保存していない出題）は待ちの題材を出さない。
 */
export function fuBreakdownPracticeTopics(
  question: FuBreakdownPracticeQuestion,
): PracticeTopic[] {
  const { answer, machiType } = question;
  const topics: PracticeTopic[] = [];
  if (answer.scoreLevel === ScoreLevel.Normal)
    topics.push({ kind: "fu", fu: answer.fu });
  if (machiType !== undefined && calculateMachiFu(machiType) > 0)
    topics.push({ kind: "machi", machi: machiType });
  return topics;
}

/** 題材を React の key・testID に使う文字列にする */
export function practiceTopicKey(topic: PracticeTopic): string {
  switch (topic.kind) {
    case "yaku":
      return `yaku-${topic.name}`;
    case "fu":
      return `fu-${topic.fu}`;
    case "machi":
      return `machi-${topic.machi}`;
  }
}

/**
 * 候補の API（`/api/yaku-practice`）へ送る条件。指定した項目を AND で結ぶ
 * 復習候補条件
 *
 * `ids` だけの形は、ストアに出ている版のアプリが送り続ける。項目は足すだけにする。
 */
export interface PracticeQuery {
  /** 役 ID のどれかを含む */
  readonly ids?: readonly ScoreYakuId[];
  /** 合計符がこの値で、満貫未満 */
  readonly fu?: number;
  /** 採用された解釈の待ちの形 */
  readonly machi?: MachiType;
}

/**
 * 題材から候補の条件を作る。引ける問題が無い題材（早見表のドラなど）は undefined
 * 復習候補条件化
 */
export function practiceQueryOf(
  topic: PracticeTopic,
): PracticeQuery | undefined {
  switch (topic.kind) {
    case "yaku": {
      const ids = practiceYakuIds(topic.name);
      return ids.length ? { ids } : undefined;
    }
    case "fu":
      return FU_VALUES.some((fu) => fu === topic.fu)
        ? { fu: topic.fu }
        : undefined;
    case "machi":
      return MACHI_TYPES.includes(topic.machi)
        ? { machi: topic.machi }
        : undefined;
  }
}

/**
 * 組み立て直した和了が条件を満たすか
 * 復習候補判定
 *
 * @design 符の題材は満貫未満に限る
 * 満貫以上は符が点数に効かず、答え方の設定によっては符を問わない。「30 符の問題」として
 * 出しても符を確かめる練習にならないので、サーバーの絞り込みとここの両方で外す。
 * 切り上げ満貫を有効にした端末では 30 符 4 翻が満貫になるため、端末のルールでも確かめる。
 */
export function practiceQueryMatches(
  query: PracticeQuery,
  { answer, facets }: ScoreFacts,
): boolean {
  const { ids, fu, machi } = query;
  if (ids && !answer.yaku.some(({ id }) => ids.includes(id))) return false;
  if (
    fu !== undefined &&
    (answer.fu !== fu || answer.scoreLevel !== ScoreLevel.Normal)
  )
    return false;
  if (machi !== undefined && facets.machi !== machi) return false;
  return true;
}

/** 属性は標準ルールの索引なので、端末のルールで再採点して同じ条件を確かめる。
 * 保存完了前の元問も除けるように、DBの行IDではなく保存時の同一性を使う。 */
export function practiceCandidates(
  rows: unknown,
  query: PracticeQuery,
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
    if (result.isErr()) continue;
    const facts = extractScoreFacts(result.value);
    if (!facts || !practiceQueryMatches(query, facts)) continue;
    seen.add(key);
    questions.push(result.value);
    if (questions.length === 3) break;
  }
  return questions;
}

export async function loadPracticeQuestions(
  site: string,
  topic: PracticeTopic,
  rules: RuleSettings,
  excluded: readonly string[],
) {
  const query = practiceQueryOf(topic);
  if (!query) return [];
  const response = await fetch(site + "/api/yaku-practice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...query, excluded }),
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Practice unavailable");
  return practiceCandidates(await response.json(), query, rules, excluded);
}

/** `reference.yaku.practice` の辞書を引く関数（題材の名前に使う 2 キーだけ） */
type TopicTranslator = (
  key: "fuTopic" | "machiTopic",
  values: Record<string, string | number>,
) => string;

/**
 * 題材の名前（「断么九」「合計30符」「嵌張待ち」）。シートと盤面の見出しに入れる
 * 復習題材名
 *
 * 符は「合計」を付け、符の内訳の 1 行（個々の加符）と読み違えないようにする。
 *
 * @param t - `reference.yaku.practice` の翻訳関数
 * @param tYaku - `yakuNames` の翻訳関数
 */
export function practiceTopicLabel(
  topic: PracticeTopic,
  t: TopicTranslator,
  tYaku: Parameters<typeof yakuLabel>[1],
): string {
  switch (topic.kind) {
    case "yaku":
      return yakuLabel(topic.name, tYaku);
    case "fu":
      return t("fuTopic", { fu: topic.fu });
    case "machi":
      return t("machiTopic", { machi: topic.machi });
  }
}
