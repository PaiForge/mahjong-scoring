"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";
import type { BreakdownKind } from "@mahjong-scoring/features/results/breakdown-tabs";
import {
  useBreakdownPanelState,
  type BreakdownPanelState,
} from "@mahjong-scoring/features/results/use-breakdown-panel-state";
import type { BreakdownSurface } from "@mahjong-scoring/features/results/breakdown-props";

/** 切り替えの 1 枠（翻数の内訳 / 符の内訳） */
export interface BreakdownPanelSection {
  readonly kind: BreakdownKind;
  /** 切り替えの文言。何の内訳かと、その合計（例: 「翻数 3翻」） */
  readonly tabLabel: ReactNode;
  /** 選んだときに出す内訳の表 */
  readonly content: ReactNode;
}

interface BreakdownPanelProps {
  /** 開閉の入口の文言（「内訳を確認」） */
  readonly title: string;
  /** 並べる内訳。並びはこの配列の順（`resolveBreakdownTabs` の `kinds`） */
  readonly sections: readonly BreakdownPanelSection[];
  /** 開いたときに選ぶ内訳。省略時は先頭 */
  readonly initialKind?: BreakdownKind;
  /**
   * 内訳の表を載せる面（既定 `raised`）
   *
   * - `raised` — 白地に淡い枠。灰の地（結果一覧のアコーディオンの本文）に置くとき
   * - `sunken` — 枠なしの淡い灰。白い面（答え合わせの表の枠・トレーニングの
   *   答え合わせの資料の面 {@link import("./answer-review-panel").AnswerReviewPanel}）
   *   の中に置くとき。白い枠を入れ子にせず、「比較表」と「その説明」を地の色で分ける
   */
  readonly surface?: BreakdownSurface;
  /**
   * 内訳の面の下・右端に添える導線（「点数表を確認」の補助リンク）
   *
   * 内訳を読み終えた人が点数表を続けて確かめられるようにする。どの内訳を
   * 選んでいても同じものを出す — 点数表は翻と符の組で引くもので、片方の
   * 内訳だけに属さない。
   */
  readonly action?: ReactNode;
  /**
   * 開閉と選択の状態（{@link useBreakdownPanelState}）。パネルの外（答え合わせの
   * 表の正解の翻数・符）から開く置き場所だけが持ち上げて渡す。省略時はパネルが
   * 自分で持つ
   */
  readonly state?: BreakdownPanelState;
}

const SURFACE_CLASSES: Readonly<Record<BreakdownSurface, string>> = {
  raised: "rounded-panel border border-panel bg-white p-3",
  sunken: "rounded-panel bg-surface-50 p-3",
};

/**
 * 翻数・符の内訳をまとめた展開エリア
 * 内訳パネル
 *
 * 内訳を出す場所はどこもこの器を使う。点数系では翻数と符の 2 つを切り替え、
 * 翻数即答・合計符では 1 つだけを渡す（入口と見た目は同じ）。
 *
 * 答え合わせの表の下に 1 行の入口だけを置き、開いたときだけ
 * 「翻数 / 符」の切り替え（面子分解のモーダルと同じ {@link ToggleGroup}）と
 * 選んだ内訳を出す。以前は翻数・符の行の直後にそれぞれ開閉の器を挟んで
 * いたが、開くと翻・符・点数の比較が縦に引き離され、両方開くと表が内訳に
 * 埋もれた。入口を 1 つにすれば閉じている間の丈は 1 行で済み、開いても
 * 答え合わせの表は分断されない。
 *
 * 切り替えを最初から出す案は採らなかった。内訳は数え直したい人が開くもので、
 * 閉じている間に切り替えの段まで領域を取ると「次の問題へ」が押し出される。
 * 内訳をモーダルで出す案も、手牌・回答と見比べられなくなるため採らなかった。
 *
 * - 既定で閉じる。不正解でも勝手に開かない。結果ページの問題別詳細は
 *   「手牌 → 面子の内訳 → 答え合わせ」と縦に伸び、トレーニングの答え合わせは
 *   直下に「次の問題へ」が続く。開いたままだと答え合わせやボタンが押し出され、
 *   盤面の丈が問題ごとに変わる。内訳が答えそのものの練習（翻数即答・合計符）
 *   でも同じで、答えは答え合わせが言うので内訳は数え直したい人が開く
 * - 開いたときの選択は呼び出し側が `initialKind` で渡す（間違えたほうの内訳）。
 *   ユーザーが選び直したらそれを保つ
 * - 内訳が 1 種類なら切り替えを出さず、その内訳をそのまま出す
 * - 問題が変わったら閉じた状態に戻す。置く側が問題ごとに作り直す（`key`）
 *
 * 入口は行全体を押せる 1 行（`min-h-11`）にする。直下に全幅の
 * 「次の問題へ」が続くため、文字の高さだけを当たり判定にすると外れた指が
 * ボタンに吸われる。文言を左、開閉の矢印（⌄、開くと上向き）を右端に置き、
 * 補助リンクではなく「この答え合わせの続きを開く」行に見せる。開いても
 * 入口は同じ位置に残り、その下に切り替えと内訳が続く。閉じている間は
 * 中身を描画しない。
 *
 * 入口を面無しで「次の問題へ」の直上に置かないこと。44px の行と全幅のボタンが
 * 余白だけで隣り合うと、入口の文字を狙って下に落ちた指をボタンが受けて問題が
 * 進む（模試で実際に起きた）。トレーニングの盤面の末尾では
 * {@link import("./answer-review-panel").AnswerReviewPanel} に入れ、
 * 点数系では答え合わせの表の面（`ResultTableFrame` の `footer`）に入れる。
 *
 * 答え合わせの表（`ResultDisplay`）では、正解の列の翻数・符の値もこのパネルを
 * その内訳で開く入口になる（`state` を持ち上げて渡す）。正解の値を見て
 * 「なぜこの翻数か」を確かめたい人が、表の下の入口を探して開いてから
 * 切り替える 2 手を省く。
 */
export function BreakdownPanel({
  title,
  sections,
  initialKind,
  surface = "raised",
  action,
  state,
}: BreakdownPanelProps) {
  const ownState = useBreakdownPanelState();
  const { isOpen, chosenKind, toggle, choose } = state ?? ownState;
  const panelId = useId();

  const selected =
    sections.find((section) => section.kind === chosenKind) ??
    sections.find((section) => section.kind === initialKind) ??
    sections[0];
  if (selected === undefined) return undefined;

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-left text-sm text-surface-600 transition-colors hover:text-foreground"
      >
        {title}
        <svg
          className={`size-4 shrink-0 text-surface-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {isOpen && (
        <div id={panelId} className="space-y-3 pb-1">
          {sections.length > 1 && (
            <div className="flex justify-center">
              <ToggleGroup
                options={sections.map((section) => ({
                  value: section.kind,
                  label: section.tabLabel,
                }))}
                selected={selected.kind}
                onChange={choose}
              />
            </div>
          )}
          {/* 内訳の表は合計の線を持つので、答え合わせの表の罫線と紛れない
              よう地の色を変えた面に載せる */}
          <div className={SURFACE_CLASSES[surface]}>{selected.content}</div>
          {action !== undefined && (
            <div className="flex justify-end">{action}</div>
          )}
        </div>
      )}
    </div>
  );
}
