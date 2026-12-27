import {
  archiveIdentityInput,
  extractScoreFacts,
  FU_VALUES,
  generateYakuNonExample,
  isContrastYakuId,
  isScoreYakuId,
  parsePracticeProblemArchiveRequest,
  rebuildAgariQuestion,
  SCORE_YAKU_NAME_MAP,
  yakuContrastOfAgari,
  type ContrastYakuId,
  type MachiType,
  type RuleSettings,
  type ScoreFacts,
  type ScoreQuestion,
  type ScoreYakuId,
  type YakuContrast,
} from "@mahjong-scoring/core";
import { ScoreLevel } from "@mahjong-scoring/core/core/constants";
import {
  MACHI_TYPES,
  calculateMachiFu,
} from "@mahjong-scoring/core/score/machi-fu";
import { ruleConfigOfSettings } from "../daily-problem/question";
import type { CurriculumChapterSlug } from "../curriculum/registry";
import {
  facetRowMatches,
  type FacetCondition,
} from "../problem-facets/categories";
import { resolveYakuCheatsheetName } from "../yaku/examples";
import { yakuLabel } from "../yaku/yaku-labels";
import { agariArchiveRequestOf } from "./archive/archive-request";
import { lessonProblemCondition } from "./score/lesson-practices";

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
  | { readonly kind: "machi"; readonly machi: MachiType }
  /** レッスンの章の内容（条件は `LESSON_PROBLEM_CONDITIONS`。章の slug が紐付けの ID） */
  | { readonly kind: "lesson"; readonly slug: CurriculumChapterSlug };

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
    case "lesson":
      return `lesson-${topic.slug}`;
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
  /** レッスンの章の slug。その章の条件（`LESSON_PROBLEM_CONDITIONS`）を足す */
  readonly lesson?: string;
}

/**
 * 候補の条件を、保存問題の属性に対する条件にする。条件にならない要求は undefined
 * 復習候補条件の属性条件化
 *
 * サーバーの絞り込み（属性の表への SQL）と端末の再確認（{@link practiceQueryMatches}）が
 * 同じ条件を使うよう、ここ 1 か所で組む。項目が 1 つも無い要求と、条件を持たない章は
 * 条件にしない（保存問題を無条件に配る・出すことになる）。
 *
 * @design 符の題材は満貫未満に限る
 * 満貫以上は符が点数に効かず、答え方の設定によっては符を問わない。「30 符の問題」として
 * 出しても符を確かめる練習にならない。切り上げ満貫を有効にした端末では 30 符 4 翻が
 * 満貫になるため、端末のルールで組み立て直した和了でも確かめる。
 */
export function practiceConditionOf(
  query: PracticeQuery,
): FacetCondition | undefined {
  const { ids, fu, machi, lesson } = query;
  if (machi !== undefined && calculateMachiFu(machi) !== 2) return undefined;
  const lessonCondition = lessonProblemCondition(lesson);
  // 章の待ちと単独指定の待ちを AND で結ぶ。矛盾する条件では出題しない。
  if (
    machi &&
    lessonCondition?.machiIn &&
    !lessonCondition.machiIn.includes(machi)
  )
    return undefined;
  if (lesson !== undefined && !lessonCondition) return undefined;
  if (
    ids === undefined &&
    fu === undefined &&
    machi === undefined &&
    !lessonCondition
  )
    return undefined;
  return {
    ...(ids && { yakuAny: ids }),
    ...(fu !== undefined && {
      fuEq: fu,
      scoreLevelIn: [ScoreLevel.Normal],
    }),
    ...lessonCondition,
    ...(machi !== undefined && { machiIn: [machi] }),
  };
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
      return MACHI_TYPES.includes(topic.machi) &&
        calculateMachiFu(topic.machi) === 2
        ? { machi: topic.machi }
        : undefined;
    case "lesson":
      return lessonProblemCondition(topic.slug)
        ? { lesson: topic.slug }
        : undefined;
  }
}

/**
 * 題材の名前が答えを明かす役（役の題材と、役を条件に持つ章）
 * 題材が明かす役
 *
 * 苦手な役の記録から除く（`omitPromptedYaku`）。符・待ちの題材は役を明かさない。
 */
export function promptedYakuIds(topic: PracticeTopic): readonly ScoreYakuId[] {
  const query = practiceQueryOf(topic);
  const condition = query && practiceConditionOf(query);
  return [...(condition?.yakuAny ?? []), ...(condition?.yakuAll ?? [])];
}

/**
 * 組み立て直した和了が条件を満たすか（分類と同じ判定 `facetRowMatches` を通す）
 * 復習候補判定
 */
export function practiceQueryMatches(
  query: PracticeQuery,
  { answer, facets }: ScoreFacts,
): boolean {
  const condition = practiceConditionOf(query);
  if (!condition) return false;
  return facetRowMatches(
    condition,
    { isMenzen: facets.isMenzen },
    {
      result: "scored",
      yaku: answer.yaku.map(({ id }) => id),
      fu: answer.fu,
      han: answer.han,
      machi: facets.machi,
      isTsumo: facets.isTsumo,
      scoreLevel: answer.scoreLevel,
    },
  );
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
    if (questions.length === BATCH_SIZE) break;
  }
  return questions;
}

/** 1 回に出す問題の数（候補の API が返す上限と同じ） */
const BATCH_SIZE = 3;

/**
 * 題材が、成立する手と成立しない手を見比べる役（core の対照役）ならその役 ID
 * 題材の対照役
 *
 * 早見表の項目が役 ID 1 つに対応する役だけ（役牌は 1 項目に複数の役 ID が対応し、
 * 対照役でもない）。
 */
export function practiceContrastYaku(
  topic: PracticeTopic,
): ContrastYakuId | undefined {
  if (topic.kind !== "yaku") return undefined;
  const [id, ...rest] = practiceYakuIds(topic.name);
  return id !== undefined && rest.length === 0 && isContrastYakuId(id)
    ? id
    : undefined;
}

/**
 * 役が付く保存問題の並びに、役が付かない手（非成立例）を混ぜる
 * 非成立例の混入
 *
 * 対照役の題材だけ。非成立例は保存問題には無い（属性の索引で「付きそうで付かない」を
 * 引けない）ので、端末のルールで生成する（core の `generateYakuNonExample`）。保存や
 * API の変更は要らず、ストアに出ている版のアプリは従来どおり付く手だけを出す。
 *
 * 回答済みの手から次の正否が確定しないよう、各問を独立に抽選する。
 * 保存問題が無いときは入口を出さず、生成に失敗したら元の問題を使う。
 */
export function withYakuNonExample(
  questions: readonly ScoreQuestion[],
  topic: PracticeTopic,
  rules: RuleSettings,
  rng: () => number = Math.random,
): ScoreQuestion[] {
  const yaku = practiceContrastYaku(topic);
  if (!yaku || questions.length === 0) return [...questions];
  const ruleConfig = ruleConfigOfSettings(rules);
  return questions
    .slice(0, BATCH_SIZE)
    .map((question) =>
      rng() < 1 / 3
        ? (generateYakuNonExample(yaku, { ruleConfig, rng }) ?? question)
        : question,
    );
}

/**
 * 出題中の和了に題材の役が付いているかと、待ちが変わると逆になる和了牌
 * 出題の役の対照
 *
 * 対照役の題材でだけ返す。答え合わせの「この手は◯◯が付く／付かない」の説明に使う。
 */
export function practiceContrastOf(
  topic: PracticeTopic,
  question: Readonly<ScoreQuestion>,
): YakuContrast | undefined {
  const yaku = practiceContrastYaku(topic);
  return yaku && yakuContrastOfAgari(question, yaku);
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

/** `reference.yaku.practice` の辞書を引く関数（題材の名前に使うキーだけ） */
type TopicTranslator = (
  key: "fuTopic" | "machiTopic" | `lessonTopics.${CurriculumChapterSlug}`,
  values: Record<string, string | number>,
) => string;

/**
 * 題材の名前（「断么九」「合計30符」「嵌張待ち」「門前の面子手」）。シートと盤面の見出しに入れる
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
    case "lesson":
      return t(`lessonTopics.${topic.slug}`, {});
  }
}
