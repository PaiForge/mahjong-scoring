"use client";

import { useEffect, useRef } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";
import type { QuotaMenu } from "@mahjong-scoring/features/quota/limits";
import type { PracticeQuotaControl } from "@mahjong-scoring/features/quota/use-practice-quota-control";

import { canResumePractice, usePracticeQuota } from "./use-practice-quota";

/**
 * URL が指す 1 問を解かせるための盤面（問題ページ用）
 * 固定の問題
 *
 * 和了形・聴牌形の盤面が同じ形で受け取る。渡さなければ、クエリの出題条件で
 * 出題し続ける play の盤面になる。
 *
 * - 無料枠を通さない（出題の許可も残数も聞かず、上限に達していても問題を
 *   隠さない）。共有や検索で初めて来た人が、その日の枠（未ログインは各練習
 *   1 問）を使い切っていても解けるようにするため。開けるのは保存済みの問題
 *   だけで ID は列挙できず、続きは通常の枠を通るので、抜け道としては小さい
 * - 「次の問題へ」はその場で出題せず、同じ練習の play へ移る。URL は常に
 *   その 1 問を指すので、同じ URL のまま別の問題に差し替えない
 * - 正解は開いた人のルール設定で決める。そのルールで組み立てられない盤面は
 *   「出題できない」案内を出し、ランダムな問題に差し替えない
 * - URL のクエリ（出題条件・`problem`・回答時間の計測）は読まない
 */
export interface PinnedProblem {
  /**
   * 盤面の JSON 文字列（`readRelatedProblem` が読む形 =
   * `JSON.stringify(PracticeProblemArchiveRequest)`）
   */
  readonly problem: string;
  /**
   * 適用済みの条件の目印（ストアの `appliedQuery`）に使う文字列
   *
   * 問題ごとに違う値にし、play のクエリ文字列と衝突させない（例:
   * `problem:<公開 ID>`）。ストアは play と共有するので、衝突すると play が
   * この問題を自分の条件の続きとみなして引き継ぐ。
   */
  readonly key: string;
  /** 問題の公開 ID。答え合わせの「共有」がこのページの URL を配るのに使う */
  readonly publicId: string;
}

/** 和了形・聴牌形のストアのうち、出題に使う部分 */
interface ScoreBoardStoreState<Options> {
  readonly isRelatedQuestion: boolean;
  readonly appliedQuery: string | undefined;
  readonly currentQuestion: unknown;
  readonly generationFailed: boolean;
  readonly generateNewQuestion: () => void;
  readonly applyPracticeQuery: (
    query: string,
    options: Options,
    relatedProblem?: string,
  ) => void;
}

/**
 * 盤面ごとに違うもの。参照が変わると出題条件の適用が走り直すので、
 * モジュールスコープの定数で渡す
 */
export interface ScoreBoardQuestionSource<Options> {
  /** 練習（回数制限の単位） */
  readonly menu: QuotaMenu;
  /** 問題を持つストア（モジュールスコープ） */
  readonly store: { readonly getState: () => ScoreBoardStoreState<Options> };
  /** クエリの出題条件から、この練習の出題に使うものを取り出す */
  readonly optionsOf: (params: URLSearchParams) => Options;
}

/**
 * 和了形・聴牌形の点数計算の盤面に問題を出す
 * 盤面の出題
 *
 * 無料枠のゲートと、URL のクエリ（出題条件）のストアへの適用・最初の 1 問の
 * 要求をまとめて持つ。問題の生成はサーバーの許可（無料枠の消費）を挟み、
 * 生成そのものはブラウザ側のストアが行う。
 *
 * @design 出題条件の適用は「クエリが変わったか」で判定する
 *
 * 出題条件はストア（モジュールスコープで、ページを離れても破棄されない）へ
 * 移し替えてから問題を作る。
 *
 * - 「問題がまだ無いか」で見ると、前回の練習の問題が残っている限り初期化が
 *   走らず、教本から `?yaku=chiitoitsu` で入っても絞り込みが無視されて
 *   前回の問題（回答済みならその結果表示）がそのまま出る。ストアを空に
 *   戻すのは設定画面の「開始」だけなので、それ以外の経路で離れると必ず踏む
 * - マウント一度きりで見ると、同じ play のままクエリだけ変える遷移
 *   （平和の練習 → 七対子の練習）で条件が入れ替わらない
 * - 逆に「問題がまだ無いか」を条件に足すと、生成失敗（generationFailed）の
 *   ときに問題が入らないまま初期化を呼び続けて止まらなくなる
 *
 * 「クエリが変わったか」は 2 段で見る。このマウントの中（ref）と、ストアに
 * 残った問題がどの条件のものか（`appliedQuery`）。後者が同じなら盤面を
 * 離れて戻ってきただけ（料金ページを見てブラウザバック等）なので、解答中の
 * 問題を引き継ぎ、無料枠を消費し直さない。引き継げる条件は
 * `canResumePractice` が決める（上限で止まっていたら聞き直す等）。
 * リロードはストアごと消えるので対象外で、1 問消費する。
 *
 * @design 固定の問題（問題ページ）はクエリの代わりに `key` を目印にする
 *
 * 許可を聞かずにその場で組み立てる。引き継ぎに `canResumePractice` を使わない
 * のは、あちらが「ゲートが許可した問題か」を見るため — 許可を聞かない固定の
 * 問題では常に否になり、戻るたびに解答中の状態が消える。組み立てに失敗して
 * いたときは引き継がない（ルール設定を変えて戻れば組み立てられることがあり、
 * 枠も減らない）。
 *
 * @param source - 盤面ごとに違うもの（モジュールスコープの定数）
 * @param isClient - hydration が済んだか。済むまでは問題を求めない
 * @param pinnedProblem - URL が指す 1 問。渡すとクエリも無料枠も見ない
 * @returns 次の 1 問の要求と、盤面に効かせるゲートの状態
 */
export function useScoreBoardQuestion<Options>(
  source: ScoreBoardQuestionSource<Options>,
  {
    isClient,
    searchParams,
    pinnedProblem,
  }: {
    readonly isClient: boolean;
    readonly searchParams: ReadonlyURLSearchParams;
    readonly pinnedProblem: PinnedProblem | undefined;
  },
): Pick<PracticeQuotaControl, "requestQuestion" | "gate" | "isChecking"> {
  const tq = useTranslations("practiceQuota");
  const quota = usePracticeQuota(source.menu, () => {
    const store = source.store.getState();
    // 返事は盤面を離れた後にも届く。「次の問題へ」で play へ移った直後に
    // 戻ると、ストアはもう問題ページの固定の問題を出しているので、play の
    // 返事でランダムな問題に差し替えない。同じ play の中では条件が必ず一致
    // するので、ここで止まるのは固定の問題に替わっているときだけ
    if (
      store.isRelatedQuestion &&
      store.appliedQuery !== searchParams.toString()
    ) {
      return;
    }
    store.generateNewQuestion();
  });
  const { requestQuestion, refreshGate } = quota;
  // 固定の問題は無料枠を通さないので、同じ練習で前に残ったゲート（ペイウォール・
  // 残数・レート制限・返事待ち）を盤面に効かせない
  const gate = pinnedProblem === undefined ? quota.gate : undefined;
  const isChecking = pinnedProblem === undefined && quota.isChecking;

  useEffect(() => {
    if (gate?.kind === "rateLimited") toast.error(tq("rateLimited"));
  }, [gate, tq]);

  // 出題条件を適用済みのクエリ文字列。undefined はこの盤面でまだ一度も
  // 初期化していないことを表す
  const appliedQueryRef = useRef<string | undefined>(undefined);
  const pinnedKey = pinnedProblem?.key;
  const pinnedBoard = pinnedProblem?.problem;
  useEffect(() => {
    if (!isClient) return;

    if (pinnedKey !== undefined) {
      if (appliedQueryRef.current === pinnedKey) return;
      appliedQueryRef.current = pinnedKey;
      const pinnedStore = source.store.getState();
      if (
        pinnedStore.appliedQuery === pinnedKey &&
        pinnedStore.currentQuestion !== undefined
      ) {
        return;
      }
      pinnedStore.applyPracticeQuery(
        pinnedKey,
        source.optionsOf(new URLSearchParams()),
        pinnedBoard,
      );
      pinnedStore.generateNewQuestion();
      return;
    }

    const query = searchParams.toString();
    if (appliedQueryRef.current === query) return;
    appliedQueryRef.current = query;

    const store = source.store.getState();
    if (
      store.appliedQuery === query &&
      canResumePractice(source.menu, {
        hasQuestion: store.currentQuestion !== undefined,
        generationFailed: store.generationFailed,
      })
    ) {
      // 残数と特典の表示だけ、離れている間の変化（購入・ログイン・日付）に
      // 追随させる。問題はそのまま
      if (store.currentQuestion) void refreshGate();
      return;
    }

    // 条件を移し、統計を戻し、前回の問題を消してから聞く。統計を戻さないと
    // 別の条件で入り直した練習の頭から前回の成績がカウンタに出たままになる。
    // 問題を消すのは、生成がサーバーの許可（無料枠の消費）を待ってから走る
    // ため — 消さないと返事が届くまで前回の問題（回答済みならその結果表示）が
    // 新しい条件の盤面に出たままになり、遅い回線では答えられる
    store.applyPracticeQuery(
      query,
      source.optionsOf(new URLSearchParams(query)),
      searchParams.get("problem") ?? undefined,
    );
    void requestQuestion();
  }, [
    source,
    isClient,
    searchParams,
    requestQuestion,
    refreshGate,
    pinnedKey,
    pinnedBoard,
  ]);

  return { requestQuestion, gate, isChecking };
}
