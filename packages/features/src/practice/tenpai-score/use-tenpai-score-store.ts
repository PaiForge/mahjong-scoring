import { rebuildRelatedProblem } from "../related-practice";
import { create } from "zustand";
import type {
  JudgementResult,
  HaiKindId,
  MachiCellAnswer,
  MachiCellJudgementMode,
  TenpaiScoreGeneratorOptions,
  TenpaiScoreQuestion,
  MachiSelectionJudgement,
  RuleSettings,
} from "@mahjong-scoring/core";
import {
  SCORE_RANGES,
  generateValidTenpaiScoreQuestion,
  judgeMachiSelection,
  toYakumanRuleConfig,
  winTypeOf,
} from "@mahjong-scoring/core";

import {
  cellKeyOf,
  listCellRefs,
  type MachiCellRef,
  type TenpaiScorePhase,
} from "./cell-ref";
import { judgeAllCells } from "./judge-cells";
import { buildPracticeQueryReset } from "../practice-query-reset";

interface TenpaiScoreState {
  /** 現在の問題 */
  currentQuestion: TenpaiScoreQuestion | undefined;
  /** 回数確認後の最初の1問にだけ採用する盤面。空文字も不正入力として扱う */
  pendingRelatedProblem: string | undefined;
  /** 今回の出題（失敗を含む）が関連問題か */
  isRelatedQuestion: boolean;
  phase: TenpaiScorePhase;
  /**
   * 直近の生成が問題を作れずに終わったか（理由は和了形の点数計算のストアと同じ:
   * 盤面が「問題が無い」を生成前としか解釈しないため、失敗を別に持つ）
   */
  generationFailed: boolean;
  /** 出題ごとに増える連番。回答フォームの key に使い、次問題への遷移で入力をクリアする */
  questionSeq: number;
  /**
   * 列（ツモ / ロン）ごとの回答欄を作り直す連番。`assignAnswer` で当てはめた
   * 列だけ増え、盤面はこれを key にしてその列の入力を空に戻す
   *
   * 回答欄の入力は当てはめるまでどのマスにも入っていない。選択を解いたり
   * 別の列を押したりした拍子に欄ごと作り直すと、誤タップ 1 回で入力が
   * 失われるので、入力を捨ててよいのは「当てはめて回答がマスに移った」
   * ときと次の問題に進んだとき（`questionSeq`）に限る
   */
  draftSeq: Readonly<Record<"tsumo" | "ron", number>>;
  options: TenpaiScoreGeneratorOptions;
  /**
   * 今の問題（または生成待ち・生成失敗）がどの出題条件のものか（理由は
   * 和了形の点数計算のストアと同じ: 盤面に戻ってきたとき同じ条件なら解答中の
   * 問題を引き継ぎ、無料枠を消費し直さない）
   */
  appliedQuery: string | undefined;
  /** 待ち牌として選んでいる牌 */
  selectedMachi: readonly HaiKindId[];
  /** 待ち牌の判定。回答するまで undefined */
  machiJudgement: MachiSelectionJudgement | undefined;
  /** 点数を当てはめる対象として選んでいるマス。同じ和了方法の列に限る */
  selectedCells: readonly MachiCellRef[];
  /** マスごとの回答（キーは `cellKeyOf`） */
  cellAnswers: Readonly<Record<string, MachiCellAnswer>>;
  /** マスごとの判定。答え合わせ前と「わからない」での開示では undefined */
  cellResults: Readonly<Record<string, JudgementResult>> | undefined;
  /** 直近の答え合わせで全体（待ち + 全マス）が正解だったか */
  isAllCorrect: boolean;
  stats: {
    total: number;
    correct: number;
  };
}

interface TenpaiScoreActions {
  generateNewQuestion: () => void;
  /**
   * 出題条件を適用して練習を始め直す（条件・成績・問題・`appliedQuery` を
   * 1 つの操作で入れ替える。生成はしない）。和了形の点数計算のストアと同じ
   *
   * relatedProblem は最初の回数確認後に採用する盤面。指定時はランダム生成を置き換える。
   */
  applyPracticeQuery: (
    query: string,
    options: Partial<TenpaiScoreGeneratorOptions>,
    relatedProblem?: string,
  ) => void;
  /** 問題を直接設定する（設定画面へ戻る前のクリアなど） */
  setQuestion: (question: TenpaiScoreQuestion | undefined) => void;
  /** 待ち牌の選択を切り替える（判定後は変えられない） */
  toggleMachi: (hai: HaiKindId) => void;
  /** 待ち牌の選択を回答する。正誤に関わらず判定を残し、`proceedToCells` を待つ */
  submitMachi: () => void;
  /** 待ち牌の判定後、点数の回答へ進む */
  proceedToCells: () => void;
  /**
   * マスの選択を切り替える
   *
   * 回答済みのマスを押しても回答は消さない — 選択に入るだけで、置き換わる
   * のはその状態で `assignAnswer` したときだけ。押した瞬間に消す形だと
   * 誤タップ 1 回で入力が失われ、確認や鍵で守る羽目になる。ツモとロンでは
   * 回答の形（翻の有無・支払いの形）が違うため、別の列のマスを押すと
   * 選択をそちらへ移す（列をまたいでまとめて答えることはできない）。
   */
  toggleCell: (cell: MachiCellRef) => void;
  /**
   * 選択中のマスすべてに同じ回答を当てはめ、未回答のマスが残っていれば
   * その先頭を続けて選択中にする
   *
   * 送り先は {@link listCellRefs} の並び = 列ごと（ツモ列を上から、
   * 続けてロン列を上から）で最初の未回答。全マスを埋めないと回答できない
   * ので、当てはめた次に触るのはほぼ必ず未回答のマスで、毎回マスを押し
   * 直す手間だけが残る。列ごとに送るのは回答欄がツモとロンで別物だから —
   * 行ごと（同じ待ちのツモ→ロン）に送ると 1 マス当てはめるたびに欄が
   * 入れ替わり、3 面待ちなら 5 回切り替わる。列ごとなら 1 回で済む。
   * ツモ列をまとめて答えた直後はロンの先頭が回答中になり、そのまま入力を
   * 続けられる。別のマスから答えたいときは押し直せばよく、選択が移る
   * だけで回答は動かない。
   */
  assignAnswer: (answer: MachiCellAnswer) => void;
  /**
   * マスの段階の入力をやり直す（解答中に答え方を切り替えたとき）
   *
   * 当てはめたマスと選択中のマスを消し、ツモ・ロン両方の `draftSeq` を進めて
   * 回答欄も空に戻す。古い答え方で当てはめたマスを新しい答え方で判定すると、
   * 問われていなかった項目のせいで不当に不正解になるため、残さずに全部消す。
   * 成績・待ちの判定・問題は触らない。`phase === "cells"` のときだけ効く —
   * 待ちの段階にはマスの入力が無く、答え合わせ中は判定したときの答え方で
   * 表示を保ち、切り替えは次の問題から効く。
   */
  resetCellAnswers: () => void;
  /** 全マスの回答を判定して答え合わせへ進む */
  submitCells: (mode: MachiCellJudgementMode) => void;
  /**
   * 無回答のまま正解を開示する（「わからない」）
   *
   * 統計には入れない。待ちの判定前なら待ちも開示（判定は付けない）。
   */
  revealAnswer: () => void;
}

/** 聴牌形の点数計算のストアの状態と操作 */
export type TenpaiScoreStore = TenpaiScoreState & TenpaiScoreActions;

const INITIAL_ANSWERING: Pick<
  TenpaiScoreState,
  | "phase"
  | "selectedMachi"
  | "machiJudgement"
  | "selectedCells"
  | "cellAnswers"
  | "cellResults"
  | "isAllCorrect"
> = {
  phase: "machi",
  selectedMachi: [],
  machiJudgement: undefined,
  selectedCells: [],
  cellAnswers: {},
  cellResults: undefined,
  isAllCorrect: false,
};

/**
 * 聴牌形の点数計算のストアを作る
 * 聴牌形の点数計算ストア生成
 *
 * 1 問の中に「待ち牌を選ぶ → マスに点数を当てはめる → 答え合わせ」の
 * 3 段階があるため、段階（{@link TenpaiScorePhase}）と段階ごとの入力を
 * まとめて持つ。問題を作り直すと入力はすべて初期化する。
 *
 * web とモバイルで同じ操作を持たせるため、ルール設定（連風牌・切り上げ
 * 満貫・ダブル役満）の読み方だけをアプリから受け取る。アプリごとに
 * 1 回だけ呼び、戻り値を共有すること。
 *
 * @param getRuleSettings 出題時に読む端末のルール設定
 * @param onQuestionAdopted 出題の採用通知。`generateNewQuestion` が問題を作れた
 *   ときだけ、ストアへ入れた直後に 1 回呼ぶ（問題の蓄積へ送る入口）。通知を
 *   描画の Effect で拾わずここ 1 箇所に置くのは、Effect だと再マウントや盤面の
 *   復元で同じ問題を重ねて拾うため。関連問題もこの操作で採用し、復元・設定画面へ
 *   戻る前のクリア（`setQuestion(undefined)`）・`applyPracticeQuery`・生成失敗は
 *   ここを通らないので通知しない。盤面を離れた後に届いた回数確認の返事で生成
 *   された問題（利用者が見ないこともある）も通知されるが、盤面の蓄積が目的なので
 *   許容する。コールバックが投げても握りつぶし（`console.warn` だけ）、出題は止めない
 */
export function createTenpaiScoreStore(
  getRuleSettings: () => RuleSettings,
  onQuestionAdopted?: (question: TenpaiScoreQuestion) => void,
) {
  return create<TenpaiScoreStore>((set, get) => ({
    currentQuestion: undefined,
    pendingRelatedProblem: undefined,
    isRelatedQuestion: false,
    generationFailed: false,
    questionSeq: 0,
    draftSeq: { tsumo: 0, ron: 0 },
    options: {
      includeFuro: true,
      allowedRanges: SCORE_RANGES,
    },
    appliedQuery: undefined,
    stats: { total: 0, correct: 0 },
    ...INITIAL_ANSWERING,

    generateNewQuestion: () => {
      const { options, pendingRelatedProblem } = get();
      const rules = getRuleSettings();
      const question =
        pendingRelatedProblem !== undefined
          ? rebuildRelatedProblem(pendingRelatedProblem, "tenpai-score", rules)
          : generateValidTenpaiScoreQuestion({
              ...options,
              renfonpaiAs4Fu: rules.renfonpaiAs4Fu,
              kiriageMangan: rules.kiriageMangan,
              yakumanRules: toYakumanRuleConfig(rules),
            });
      set((state) => ({
        currentQuestion: question,
        pendingRelatedProblem: undefined,
        isRelatedQuestion: pendingRelatedProblem !== undefined,
        generationFailed: question === undefined,
        questionSeq: state.questionSeq + 1,
        ...INITIAL_ANSWERING,
      }));
      if (question === undefined || onQuestionAdopted === undefined) return;
      try {
        onQuestionAdopted(question);
      } catch (error) {
        // 通知の失敗で練習を止めない（問題はすでにストアに入っている）
        console.warn("onQuestionAdopted failed", error);
      }
    },

    applyPracticeQuery: (query, options, relatedProblem) => {
      set((state) => ({
        ...buildPracticeQueryReset(state, query, options, INITIAL_ANSWERING),
        pendingRelatedProblem: relatedProblem,
        isRelatedQuestion: false,
      }));
    },

    setQuestion: (question) => {
      set((state) => ({
        currentQuestion: question,
        pendingRelatedProblem: undefined,
        isRelatedQuestion: false,
        // 設定画面へ戻る前のクリア（setQuestion(undefined)）は失敗ではない
        generationFailed: false,
        // 直接入れた問題はどの条件のものでもない（「開始」の後は作り直す）
        appliedQuery: undefined,
        questionSeq: state.questionSeq + 1,
        ...INITIAL_ANSWERING,
      }));
    },

    toggleMachi: (hai) => {
      const { phase, machiJudgement, selectedMachi } = get();
      if (phase !== "machi" || machiJudgement) return;
      set({
        selectedMachi: selectedMachi.includes(hai)
          ? selectedMachi.filter((h) => h !== hai)
          : [...selectedMachi, hai],
      });
    },

    submitMachi: () => {
      const { currentQuestion, phase, machiJudgement, selectedMachi } = get();
      if (!currentQuestion || phase !== "machi" || machiJudgement) return;
      set({
        machiJudgement: judgeMachiSelection(currentQuestion, selectedMachi),
      });
    },

    proceedToCells: () => {
      const { phase, machiJudgement } = get();
      if (phase !== "machi" || !machiJudgement) return;
      set({ phase: "cells" });
    },

    toggleCell: (cell) => {
      const { phase, selectedCells } = get();
      if (phase !== "cells") return;
      const key = cellKeyOf(cell);

      if (selectedCells.some((c) => cellKeyOf(c) === key)) {
        set({
          selectedCells: selectedCells.filter((c) => cellKeyOf(c) !== key),
        });
        return;
      }

      const sameColumn = selectedCells.every((c) => c.isTsumo === cell.isTsumo);
      set({ selectedCells: sameColumn ? [...selectedCells, cell] : [cell] });
    },

    assignAnswer: (answer) => {
      const { currentQuestion, phase, selectedCells, cellAnswers, draftSeq } =
        get();
      if (!currentQuestion || phase !== "cells" || selectedCells.length === 0)
        return;
      const next: Record<string, MachiCellAnswer> = { ...cellAnswers };
      for (const cell of selectedCells) next[cellKeyOf(cell)] = answer;
      // 選択中のマスは同じ列に限られる（toggleCell が保証する）
      const column = winTypeOf(selectedCells[0].isTsumo);
      // 残った未回答のマスの先頭へ選択を送る。埋まっていれば選択は空に戻り、
      // 「回答する」が押せるようになる
      const nextCell = listCellRefs(currentQuestion).find(
        (cell) => !(cellKeyOf(cell) in next),
      );
      set({
        cellAnswers: next,
        selectedCells: nextCell ? [nextCell] : [],
        draftSeq: { ...draftSeq, [column]: draftSeq[column] + 1 },
      });
    },

    resetCellAnswers: () => {
      const { phase, draftSeq } = get();
      if (phase !== "cells") return;
      set({
        cellAnswers: {},
        selectedCells: [],
        draftSeq: { tsumo: draftSeq.tsumo + 1, ron: draftSeq.ron + 1 },
      });
    },

    submitCells: (mode) => {
      const { currentQuestion, phase, cellAnswers, machiJudgement, stats } =
        get();
      if (!currentQuestion || phase !== "cells") return;

      const { results, allCorrect } = judgeAllCells(
        currentQuestion,
        cellAnswers,
        mode,
      );
      const isAllCorrect = (machiJudgement?.isCorrect ?? false) && allCorrect;
      set({
        phase: "result",
        cellResults: results,
        selectedCells: [],
        isAllCorrect,
        stats: {
          total: stats.total + 1,
          correct: stats.correct + (isAllCorrect ? 1 : 0),
        },
      });
    },

    revealAnswer: () => {
      const { currentQuestion, phase } = get();
      if (!currentQuestion || phase === "result") return;
      set({
        phase: "result",
        selectedCells: [],
        cellResults: undefined,
        isAllCorrect: false,
      });
    },
  }));
}
