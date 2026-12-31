import {
  yakuAnswerRecordOfScore,
  type YakuAnswerRecord,
} from "../../yaku-weakness/record";
import { rebuildRelatedProblem } from "../related-practice";
import { create } from "zustand";
import type {
  SanmaRuleId,
  ScoreQuestion,
  UserAnswer,
  JudgementResult,
  QuestionGeneratorOptions,
  RuleSettings,
} from "@mahjong-scoring/core";
import type { ScorePracticeModeFlags } from "./generator-options";
import {
  DEFAULT_SANMA_RULE_ID,
  SCORE_RANGES,
  allowsDoubleYakuman,
  generateValidScoreQuestion,
  judgeAnswer,
  toYakumanRuleConfig,
} from "@mahjong-scoring/core";
import { notifyListener } from "../notify-listener";
import { questionAllowsDoubleYakuman } from "./question-double-yakuman";
import { buildPracticeQueryReset } from "../practice-query-reset";

interface AgariScoreState {
  /** 現在の問題 */
  currentQuestion: ScoreQuestion | undefined;
  /** 回数確認後の最初の1問にだけ採用する盤面。空文字も不正入力として扱う */
  pendingRelatedProblem: string | undefined;
  /** 今回の出題（失敗を含む）が関連問題か */
  isRelatedQuestion: boolean;
  /** ユーザーの回答 */
  userAnswer: UserAnswer | undefined;
  /** 判定結果 */
  judgementResult: JudgementResult | undefined;
  /** 回答済みかどうか */
  isAnswered: boolean;
  /**
   * 直近の生成が問題を作れずに終わったか。
   * 生成失敗フラグ
   *
   * `generateValidScoreQuestion` はリトライを使い切ると undefined を返す。
   * 盤面は「問題が無い」を生成前（スケルトン）としか解釈しないため、
   * このフラグ無しでは失敗時にスケルトンのまま固まり、終了導線も出ない。
   * 出題条件を絞れるほど（役の指定等）この経路は現実に踏まれる。
   */
  generationFailed: boolean;
  /** 出題ごとに増える連番。回答フォームの key に使い、次問題への遷移で入力をクリアする */
  questionSeq: number;
  /** 問題生成オプション */
  options: QuestionGeneratorOptions;
  /**
   * 今の問題（または生成待ち・生成失敗）がどの出題条件のものか。play の
   * クエリ文字列をそのまま持つ。
   * 適用済みクエリ
   *
   * 盤面に戻ってきたとき（料金ページを見てブラウザバック等）、同じ条件なら
   * 解答中の問題を引き継ぎ、無料枠を消費し直さないための目印。盤面の
   * ローカルな ref では再マウントで消えるので、問題と一緒にここに置く。
   * undefined は「まだどの条件も適用していない」（設定画面の「開始」で
   * 空に戻した直後もここに戻る）。
   */
  appliedQuery: string | undefined;
  /** 統計 */
  stats: {
    total: number;
    correct: number;
  };
}

interface AgariScoreActions {
  /** 新しい問題を生成 */
  generateNewQuestion: () => void;
  /**
   * 出題条件を適用して練習を始め直す
   *
   * 条件をストアへ移し、成績を戻し、前回の問題を消して、`appliedQuery` に
   * クエリを控える。生成はしない（サーバーの許可を待ってから呼び出し側が
   * `generateNewQuestion` を呼ぶ）。条件の更新と問題の無効化を 1 つの操作に
   * しているのは、クエリだけ新しく問題は古いという状態を作らないため。
   *
   * relatedProblem は最初の回数確認後に採用する盤面。指定時はランダム生成を置き換える。
   */
  applyPracticeQuery: (
    query: string,
    options: Partial<QuestionGeneratorOptions>,
    relatedProblem?: string,
  ) => void;
  /** 回答を送信 */
  submitAnswer: (answer: UserAnswer, mode: ScorePracticeModeFlags) => void;
  /** 次の問題へ */
  /**
   * 無回答のまま正解を開示する（「わからない」）
   *
   * 回答ではないため統計（total / correct）には含めない。
   * 開示後は回答時と同じ結果表示から「次の問題へ」で進む。
   */
  revealAnswer: () => void;
  /** 問題を直接設定 */
  setQuestion: (question: ScoreQuestion | undefined) => void;
}

/** 和了形の点数計算のストアの状態と操作 */
export type AgariScoreStore = AgariScoreState & AgariScoreActions;

/** 1 問を解き始める前の回答の状態（出題・設定の適用・問題の差し替えで戻す） */
const INITIAL_ANSWERING: Pick<
  AgariScoreState,
  "userAnswer" | "judgementResult" | "isAnswered"
> = {
  userAnswer: undefined,
  judgementResult: undefined,
  isAnswered: false,
};

/**
 * 和了形の点数計算のストアを作る
 * 点数練習ストア生成
 *
 * 出題・回答の判定・成績を持つ。web とモバイルで同じ操作を持たせるため、
 * ルール設定（連風牌・切り上げ満貫・ダブル役満）の読み方だけをアプリから
 * 受け取る。アプリごとに 1 回だけ呼び、戻り値を共有すること。
 *
 * @param getRuleSettings 出題・判定時に読む端末のルール設定
 * @param onYakuAnswered 役の解答の通知。役を答える設定（`mode.requireYaku`）で解答を
 *   確定したときだけ、役ごとの結果（選べた・見落とした・誤って選んだ）を 1 回渡す
 *   （苦手な役の記録へ送る入口）。点数だけを答えた解答と「わからない」では呼ばない —
 *   役を選んでいない解答からは、どの役を見落としたかが分からない
 * @param onQuestionAdopted 出題の採用通知。`generateNewQuestion` が問題を作れた
 *   ときだけ、ストアへ入れた直後に 1 回呼ぶ（問題の蓄積へ送る入口）。通知を
 *   描画の Effect で拾わずここ 1 箇所に置くのは、Effect だと再マウントや盤面の
 *   復元で同じ問題を重ねて拾うため。関連問題もこの操作で採用し、復元・設定画面へ
 *   戻る前のクリア（`setQuestion(undefined)`）・`applyPracticeQuery`・生成失敗は
 *   ここを通らないので通知しない。盤面を離れた後に届いた回数確認の返事で生成
 *   された問題（利用者が見ないこともある）も通知されるが、盤面の蓄積が目的なので
 *   許容する。コールバックが投げても握りつぶし（`console.warn` だけ）、出題は止めない
 *
 * @param getSanmaRule URL で受けた三麻の盤面を組み立てるときに読む端末の三麻のルール。
 *   三麻の問題を新しく作るときは、出題条件（`options.sanma`。URL の `?table=`）の
 *   ルールを使う
 *
 * 三麻の問題（`question.sanma` を持つ）では、採点のルールを問題が持つ三麻の
 * ルールから読む（端末のルール設定を読まない）。`onYakuAnswered` は呼ばない —
 * 苦手な役の記録は、役別の練習（四麻）へ送る入口なので四麻の解答だけを数える。
 */
export function createAgariScoreStore(
  getRuleSettings: () => RuleSettings,
  onQuestionAdopted?: (question: ScoreQuestion) => void,
  onYakuAnswered?: (record: YakuAnswerRecord) => void,
  getSanmaRule: () => SanmaRuleId = () => DEFAULT_SANMA_RULE_ID,
) {
  return create<AgariScoreStore>((set, get) => ({
    currentQuestion: undefined,
    pendingRelatedProblem: undefined,
    isRelatedQuestion: false,
    ...INITIAL_ANSWERING,
    generationFailed: false,
    questionSeq: 0,
    options: {
      includeFuro: true,
      includeChiitoi: false,
      allowedRanges: SCORE_RANGES,
    },
    appliedQuery: undefined,
    stats: {
      total: 0,
      correct: 0,
    },

    generateNewQuestion: () => {
      const { options, pendingRelatedProblem } = get();
      const rules = getRuleSettings();
      const { renfonpaiAs4Fu, kiriageMangan } = rules;
      const question =
        pendingRelatedProblem !== undefined
          ? rebuildRelatedProblem(
              pendingRelatedProblem,
              "agari-score",
              rules,
              getSanmaRule(),
            )
          : generateValidScoreQuestion(
              {
                ...options,
                renfonpaiAs4Fu,
                kiriageMangan,
                yakumanRules: toYakumanRuleConfig(rules),
              },
              // 既定の100回では、役の絞り込み（requiredYaku）で出現率2%の役を
              // 指定したとき約13%の確率で取り逃す。500回なら0.004%（1回0.08ms実測
              // なので最悪でも40ms）。allowlist の根拠は core の filterable-yaku.ts
              500,
            );
      set((state) => ({
        currentQuestion: question,
        pendingRelatedProblem: undefined,
        isRelatedQuestion: pendingRelatedProblem !== undefined,
        ...INITIAL_ANSWERING,
        generationFailed: question === undefined,
        questionSeq: state.questionSeq + 1,
      }));
      if (question === undefined || onQuestionAdopted === undefined) return;
      notifyListener("onQuestionAdopted", () => onQuestionAdopted(question));
    },

    submitAnswer: (answer: UserAnswer, mode: ScorePracticeModeFlags) => {
      const { currentQuestion, stats, isAnswered } = get();
      if (!currentQuestion || isAnswered) return;

      const result = judgeAnswer(currentQuestion, answer, {
        ...mode,
        // ダブル役満採用時は 26 翻を役満へ丸めずに別の答えとして判定する
        allowDoubleYakuman: questionAllowsDoubleYakuman(
          currentQuestion,
          allowsDoubleYakuman(toYakumanRuleConfig(getRuleSettings())),
        ),
      });

      set({
        userAnswer: answer,
        judgementResult: result,
        isAnswered: true,
        stats: {
          total: stats.total + 1,
          correct: stats.correct + (result.isCorrect ? 1 : 0),
        },
      });

      if (!mode.requireYaku || onYakuAnswered === undefined) return;
      if (currentQuestion.sanma !== undefined) return;
      notifyListener("onYakuAnswered", () => {
        const record = yakuAnswerRecordOfScore(currentQuestion, answer.yakus);
        if (record) onYakuAnswered(record);
      });
    },

    revealAnswer: () => {
      const { currentQuestion, isAnswered } = get();
      if (!currentQuestion || isAnswered) return;
      set({
        userAnswer: undefined,
        judgementResult: undefined,
        isAnswered: true,
      });
    },

    applyPracticeQuery: (query, options, relatedProblem) => {
      set((state) => ({
        ...buildPracticeQueryReset(state, query, options, INITIAL_ANSWERING),
        pendingRelatedProblem: relatedProblem,
        isRelatedQuestion: false,
      }));
    },

    setQuestion: (question: ScoreQuestion | undefined) => {
      set((state) => ({
        currentQuestion: question,
        pendingRelatedProblem: undefined,
        isRelatedQuestion: false,
        ...INITIAL_ANSWERING,
        // 設定画面へ戻る前のクリア（setQuestion(undefined)）は失敗ではない
        generationFailed: false,
        // 直接入れた問題はどの条件のものでもない。「開始」で空に戻した後は
        // 同じクエリで入っても引き継がず作り直す
        appliedQuery: undefined,
        questionSeq: state.questionSeq + 1,
      }));
    },
  }));
}
