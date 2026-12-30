import type { TenpaiScoreQuestion } from "../problem/tenpai-score/types";
import { resolveMentsuBreakdowns } from "../score/mentsu-structure";
import { AGARI_TEHAI_PATTERNS } from "./agari";
import { TENPAI_TEHAI_PATTERNS } from "./tenpai";
import type {
  AgariTehaiPatternQuestion,
  TehaiPattern,
  TehaiPatternHit,
  TehaiPatternKey,
} from "./types";

/**
 * 採点上の注意を要する手牌パターンのレジストリ
 *
 * 点数差を条件にするのは、待ちの取り方・ロンの明刻・高め三色 / 一通だけ。ほかの
 * パターンは、丸め・上限で同額でも役や符の読み替えを教える。待ち変化（machi-henka）は
 * 点数ではなく、別の待ちで役・翻・符のどれかが変わることを条件にする。
 * 問題の性質であり、誤答の原因を断定するものではない。1 問に複数付いてよい。
 *
 * 分類用の保存属性や leaderboard_key には追加しない。既存の分類は和了 1 つの事実に
 * SQL と共通の条件を当てる仕組みで、候補間・待ち間の比較とは粒度が異なる。
 * 今回は保存属性・採点を変えないため SCORING_VERSION を更新しない。将来保存属性へ
 * 統合する際は、属性の版とルール差の比較対象を合わせて見直す必要がある。
 */
export const TEHAI_PATTERNS: readonly TehaiPattern[] = [
  ...AGARI_TEHAI_PATTERNS,
  ...TENPAI_TEHAI_PATTERNS,
];

/**
 * 和了形から手牌パターンと根拠を取り出す純粋関数
 * 和了形手牌パターン検出
 *
 * buildScoreQuestion 等が組み立てた問題か、保存された出題から復元した同じ項目を渡す。候補はその問題のルール・立直・ドラで
 * 一度だけ解決する。役なしの解釈は候補に入らず、形だけの全解釈を網羅する関数ではない。
 * 判定結果の順序はレジストリ順。候補の配列や問題は変更しない。
 */
export function detectAgariTehaiPatterns(
  question: Readonly<AgariTehaiPatternQuestion>,
): readonly TehaiPatternHit[] {
  const candidates = resolveMentsuBreakdowns(question.tehai, question);
  return TEHAI_PATTERNS.flatMap((pattern) => {
    const evidence = pattern.detectAgari?.(question, candidates);
    return evidence ? [{ key: pattern.key, evidence }] : [];
  });
}

/**
 * 和了形が手牌パターン 1 つに当たるか
 * 和了形手牌パターン単独判定
 *
 * 問題の生成のように、候補を何度も引き直しながら 1 つの形だけを確かめる用途で使う。
 * {@link detectAgariTehaiPatterns} は待ちごとの採点（machi-henka）まで含めて全パターンを
 * 調べるので、そこでは重い。
 */
export function matchesAgariTehaiPattern(
  question: Readonly<AgariTehaiPatternQuestion>,
  key: TehaiPatternKey,
): boolean {
  const pattern = TEHAI_PATTERNS.find((entry) => entry.key === key);
  return (
    pattern?.detectAgari?.(
      question,
      resolveMentsuBreakdowns(question.tehai, question),
    ) !== undefined
  );
}

/**
 * 聴牌形の待ち間パターンと根拠を取り出す純粋関数
 * 聴牌形手牌パターン検出
 *
 * buildTenpaiScoreQuestion 等が組み立てた問題を渡す。和了形のタグは自動合併しない。
 * 各和了のタグが必要なら waits の各 ScoreQuestion に detectAgariTehaiPatterns を使う。
 * ロン役なしは比較対象に残す。全待ちツモ可能・2 待ち以上という既存の出題境界を守る。
 */
export function detectTenpaiTehaiPatterns(
  question: Readonly<TenpaiScoreQuestion>,
): readonly TehaiPatternHit[] {
  return TEHAI_PATTERNS.flatMap((pattern) => {
    const evidence = pattern.detectTenpai?.(question);
    return evidence ? [{ key: pattern.key, evidence }] : [];
  });
}
