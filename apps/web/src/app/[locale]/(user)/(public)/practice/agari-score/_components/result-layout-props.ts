import type { ReactNode } from "react";
import type {
  FuDetail,
  ScoreQuestion,
  TableFormat,
} from "@mahjong-scoring/core";
import type { ScoreResultValueRows } from "@mahjong-scoring/features/results/score-result-rows";
import type { ScoreResultView } from "@mahjong-scoring/features/results/score-result-view";
import type { ScoreTableFocus } from "@mahjong-scoring/features/score-table/focus";

/**
 * 答え合わせの 2 つの形（デスクトップ幅の表 / スマホ幅の一覧）が受け取る値
 * 結果表示の形の入力
 *
 * 何を出すか（役の振り分け・行の値・内訳の並び）と、モーダル（役一覧・点数表）の
 * 開き方は `ResultDisplay` が 1 度だけ決めて両方の形へ同じものを渡す。形の側は
 * 並べ方と、その形に固有の開閉の状態だけを持つ。
 */
export interface ResultLayoutProps {
  /** 既に白い枠を持つ面の中に置くか（聴牌形の点数計算のタブパネル） */
  readonly embedded: boolean;
  /** 役の行を出すか（役も答える設定） */
  readonly requireYaku: boolean;
  readonly view: Pick<
    ScoreResultView,
    | "judged"
    | "answeredYakuJudgements"
    | "correctYakuJudgements"
    | "breakdownTabs"
    | "initialBreakdown"
  >;
  /** 翻数・符・点数の行の値 */
  readonly rows: ScoreResultValueRows;
  /** 正解の翻数と符（内訳の見出しと切り上げ後の符） */
  readonly answer: Pick<ScoreQuestion["answer"], "han" | "fu">;
  /** 出題の符の内訳（符の行の文言を辞書で引き直すため） */
  readonly fuDetails: readonly FuDetail[] | undefined;
  /** 翻数の表記（役満の呼び方を含む） */
  readonly hanDisplay: (han: number) => string;
  /** この和了の点数表での位置 */
  readonly scoreTableFocus: ScoreTableFocus;
  /** 問題の対局の形式。点数表の抜粋をこの形式の表で出す */
  readonly tableFormat: TableFormat;
  /** 役一覧を開く。役を渡すとその役へ着地させる */
  readonly onOpenYakuList: (yakuName?: string) => void;
  /** 点数表の全体を開く。`highlight` が真なら正解のセルをハイライトする */
  readonly onOpenScoreTable: (highlight: boolean) => void;
  /** 符の内訳の表の下に置くもの（合計符・待ちの形の練習の入口） */
  readonly fuPractice?: ReactNode;
  /** 面の末尾、内訳の入口の下に区切って置くもの（`ResultDisplay` の `notes`） */
  readonly notes?: ReactNode;
}
