import {
  parsePracticeProblemArchiveRequest,
  rebuildAgariQuestion,
  rebuildTenpaiQuestion,
  resolveMachiHenka,
  type AgariTehaiPatternQuestion,
  type ArchiveKind,
  type PracticeProblemArchiveRequest,
  type RuleSettings,
  type SanmaRuleId,
  type ScoreQuestion,
  type TenpaiScoreQuestion,
} from "@mahjong-scoring/core";

import { ruleConfigOfSettings } from "../daily-problem/question";
import {
  agariArchiveRequestOf,
  tenpaiArchiveRequestOf,
} from "./archive/archive-request";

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
 *
 * 保存した問題を指す短い URL（`/problems/<公開 ID>`）ができても、アプリ内の関連問題の
 * リンクはこの形のままにする。短い URL は問題を保存して初めて決まるが、関連問題の
 * リンクは解説 1 つに複数あり、描くたびに保存の通信をするのは見合わない。盤面を
 * クエリに載せるこの形なら、未ログインでも通信なしで作れる。URL は長くなるが、play は
 * noindex なので検索には影響しない。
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

/**
 * URL で受けた盤面を、開いた人のルールで問題に組み立て直す
 * 関連問題復元
 *
 * @param rules 四麻の盤面を採点する端末のルール設定
 * @param sanmaRule 三麻の盤面を採点する端末の三麻のルール（和了形だけ）。どちらの
 *   形式の盤面かは開くまで分からないので、呼び出し側は両方を渡す
 */
export function rebuildRelatedProblem(
  value: string,
  kind: "agari-score",
  rules: RuleSettings,
  sanmaRule?: SanmaRuleId,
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
  sanmaRule?: SanmaRuleId,
): ScoreQuestion | TenpaiScoreQuestion | undefined {
  const problem = readRelatedProblem(value, kind);
  if (!problem) return undefined;
  const config = ruleConfigOfSettings(rules);
  const built =
    problem.kind === "agari-score"
      ? rebuildAgariQuestion(problem.payload, config, sanmaRule)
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

/** 聴牌形の問題のリンク。保存と同じ検証を通らない盤面では持たない */
function tenpaiLink(
  question: TenpaiScoreQuestion | undefined,
): Pick<RelatedPractice, "tenpaiHref" | "tenpaiQuestion"> {
  if (!question) return {};
  const problem = tenpaiArchiveRequestOf(question);
  return parsePracticeProblemArchiveRequest(problem).isOk()
    ? { tenpaiHref: relatedPracticeHref(problem), tenpaiQuestion: question }
    : {};
}

/**
 * 和了形の解説から、同じ聴牌形の別の待ちを解く関連問題を作る
 *
 * 同じ和了牌の解釈の比較とは区別し、元の13枚から別の和了牌を求める。
 *
 * 出すのは、元の和了から役・翻・符のどれかが変わる待ちだけ（`resolveMachiHenka`）。
 * 変わる待ちが 1 つも無い手では、待ちをまとめて解く問題も出さない（どの待ちも同じ
 * 答えで、比べるものが無い）。注意書きの「和了牌で役が変わる形」等と同じ判定なので、
 * 変わる待ちがある手では必ず注意書きの入口があり、開けば関連問題がある。
 */
export function relatedPracticeFromAgari(
  question: Readonly<AgariTehaiPatternQuestion>,
): RelatedPractice {
  const henka = resolveMachiHenka(question);
  if (!henka) return { agari: [] };
  return { agari: agariLinks(henka.changed), ...tenpaiLink(henka.tenpai) };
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
