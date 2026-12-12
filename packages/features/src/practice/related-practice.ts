import {
  ARCHIVE_SCHEMA_VERSION,
  doubleWindJantouFu,
  parsePracticeProblemArchiveRequest,
  rebuildAgariQuestion,
  rebuildTenpaiQuestion,
  toTenpaiProblemPayload,
  toYakumanRuleConfig,
  validateTehai13,
  type AgariTehaiPatternQuestion,
  type ArchiveKind,
  type PracticeProblemArchiveRequest,
  type RuleSettings,
  type ScoreQuestion,
  type TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import { agariArchiveRequestOf } from "./archive/archive-request";

/** URL には正解を入れず、保存と同じ検証を通る盤面だけを渡す。 */
export const RELATED_PROBLEM_PARAM = "problem";

/**
 * 関連問題を解く盤面への URL を作る（クエリは盤面の `problem` だけ）
 *
 * 答え方（役・翻数と符を問うか、5 翻以上を翻数で答えるか、満貫以上でも符を
 * 問うか）は利用者が保存した設定に従うので、リンクに載せない。答え方を変えたい
 * ときは解答中の画面で切り替えられる。以前は `han_fu`・`exact_han`・
 * `fu_mangan` を載せて翻数と符の回答を強制していたが、強制する理由は残って
 * おらず、アプリでは後続の通常の問題にまで掛かっていた。翻数・符の内訳は
 * 答え合わせの表に常に出るので、関連問題の意図（待ちやツモ・ロンで符が
 * 変わる）は強制しなくても読める。
 */
export function relatedPracticeHref(
  problem: PracticeProblemArchiveRequest,
): string {
  const params = new URLSearchParams({
    [RELATED_PROBLEM_PARAM]: JSON.stringify(problem),
  });
  return `/practice/${problem.kind}/play?${params}`;
}

/** 外部からの URL も受けるため、長さ・構造・牌数・採点可能性を検証する。 */
export function readRelatedProblem(
  value: string,
  kind: ArchiveKind,
): PracticeProblemArchiveRequest | undefined {
  if (value.length > 4096) return undefined;
  try {
    const parsed = parsePracticeProblemArchiveRequest(JSON.parse(value));
    return parsed.isOk() && parsed.value.kind === kind
      ? parsed.value
      : undefined;
  } catch {
    return undefined;
  }
}

export function rebuildRelatedProblem(
  value: string,
  kind: "agari-score",
  rules: RuleSettings,
): ScoreQuestion | undefined;
export function rebuildRelatedProblem(
  value: string,
  kind: "tenpai-score",
  rules: RuleSettings,
): TenpaiScoreQuestion | undefined;
export function rebuildRelatedProblem(
  value: string,
  kind: ArchiveKind,
  rules: RuleSettings,
): ScoreQuestion | TenpaiScoreQuestion | undefined {
  const problem = readRelatedProblem(value, kind);
  if (!problem) return undefined;
  const config = {
    doubleWindJantouFu: doubleWindJantouFu(rules.renfonpaiAs4Fu),
    kiriageMangan: rules.kiriageMangan,
    ...toYakumanRuleConfig(rules),
  };
  const built =
    problem.kind === "agari-score"
      ? rebuildAgariQuestion(problem.payload, config)
      : rebuildTenpaiQuestion(problem.payload, config);
  return built.isOk() ? built.value : undefined;
}

export interface RelatedAgariPractice {
  readonly question: ScoreQuestion;
  readonly href: string;
}
export interface RelatedPractice {
  readonly agari: readonly RelatedAgariPractice[];
  readonly tenpaiHref?: string;
  /** `tenpaiHref` の出題（カードに聴牌形の手牌と待ちを描くため。正解は描かない） */
  readonly tenpaiQuestion?: TenpaiScoreQuestion;
}

function agariLinks(
  questions: readonly ScoreQuestion[],
): RelatedAgariPractice[] {
  return questions.flatMap((question) => {
    const problem = agariArchiveRequestOf(question);
    return parsePracticeProblemArchiveRequest(problem).isOk()
      ? [{ question, href: relatedPracticeHref(problem) }]
      : [];
  });
}

/** 同じ和了牌の解釈の比較とは区別し、元の13枚から別の和了牌を求める。 */
export function relatedPracticeFromAgari(
  question: Readonly<AgariTehaiPatternQuestion>,
): RelatedPractice {
  const empty: RelatedPractice = { agari: [] };
  // 保存結果などで局面が欠けているとき、架空のドラ・立直を補って出題しない。
  if (!question.doraMarkers || (question.isRiichi && !question.uraDoraMarkers))
    return empty;
  const index = question.tehai.closed.indexOf(question.agariHai);
  if (index < 0) return empty;
  const closed = question.tehai.closed.filter((_, i) => i !== index);
  const hand = validateTehai13({ ...question.tehai, closed });
  if (hand.isErr()) return empty;
  const payload = toTenpaiProblemPayload({
    tehai: hand.value,
    jikaze: question.jikaze,
    bakaze: question.bakaze,
    doraMarkers: question.doraMarkers,
    isRiichi: question.isRiichi ?? false,
    uraDoraMarkers: question.uraDoraMarkers,
    waits: [],
  });
  const request: PracticeProblemArchiveRequest = {
    kind: "tenpai-score",
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    payload,
  };
  if (parsePracticeProblemArchiveRequest(request).isErr()) return empty;
  const built = rebuildTenpaiQuestion(payload, question.ruleConfig ?? {});
  if (built.isErr()) return empty;
  const alternatives = built.value.waits.flatMap((wait) => {
    if (wait.agariHai === question.agariHai) return [];
    const alternative = question.isTsumo ? wait.tsumo : wait.ron;
    return alternative ? [alternative] : [];
  });
  return {
    agari: agariLinks(alternatives),
    tenpaiHref: relatedPracticeHref(request),
    tenpaiQuestion: built.value,
  };
}

/** 聴牌形の解説から、待ちごとの和了形を1問ずつ復習する。役なしロンは出さない。 */
export function relatedPracticeFromTenpai(
  question: Readonly<TenpaiScoreQuestion>,
): RelatedPractice {
  return {
    agari: agariLinks(
      question.waits.flatMap((wait) =>
        wait.ron ? [wait.tsumo, wait.ron] : [wait.tsumo],
      ),
    ),
  };
}
