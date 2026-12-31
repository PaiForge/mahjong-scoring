import { PREFERENCES_PATH } from "../routes";

/**
 * 設定ページ内の各設定項目へのアンカー。
 *
 * 教本（`/lessons/*`）などページ外から特定の設定項目へ直接リンクするために使う。
 * 設定項目は今後増えていくため、リンク側で `/preferences#...` を直接書かず
 * ここの定数を経由させ、id とリンク先がずれないようにする。web は要素の id と
 * URL のハッシュ（{@link preferencesHref}）、アプリは同じ値をクエリ
 * （{@link preferencesItemHref}）で渡す — ネイティブの画面にハッシュは無い。
 */
export const PREFERENCE_ANCHORS = {
  /** 三麻で使うルール（天鳳 / 雀魂） */
  sanmaRule: "sanma-rule",
  /** 連風牌（場風＝自風）の雀頭を4符にするか */
  renfonpai: "renfonpai",
  /** 30符4翻・60符3翻を満貫に切り上げるか（切り上げ満貫） */
  kiriageMangan: "kiriage-mangan",
  /** ダブル役満・複合役満の採否（設定群の先頭項目に付ける） */
  doubleYakuman: "double-yakuman",
  /** トレーニングで正解したとき自動で次の問題へ進むか */
  autoAdvanceOnCorrect: "auto-advance-on-correct",
  /** 画面の配色（システムに合わせる / ライト / ダーク） */
  appearance: "appearance",
  /** ドラを表示牌ではなくドラそのもので表示するか */
  doraDisplay: "dora-display",
  /** 教本本文の語を用語リンクにするか */
  termLinks: "term-links",
  /** 符と翻を「30符 4翻」の符→翻の順で出すか */
  fuHanOrder: "fu-han-order",
  /** 点数をタイルではなく選択欄（select）で答えるか */
  scoreInput: "score-input",
  /** 子のツモの点数を「子から」「親から」の 2 つに分けて選ぶか */
  koTsumoInput: "ko-tsumo-input",
  /** 練習の盤面で手牌の上下をランダムにするか（Pro） */
  tileOrientation: "tile-orientation",
  /** 練習の盤面で手牌を理牌せずに並べるか（Pro） */
  tileOrder: "tile-order",
  /** ランキングに自分を表示しないか */
  leaderboardVisibility: "leaderboard-visibility",
} as const;

export type PreferenceAnchor =
  (typeof PREFERENCE_ANCHORS)[keyof typeof PREFERENCE_ANCHORS];

/** 設定ページの特定項目への href（例: `/preferences#renfonpai`）。 */
export function preferencesHref(anchor: PreferenceAnchor): string {
  return `${PREFERENCES_PATH}#${anchor}`;
}

/** 設定の項目を指すクエリの名前（アプリ。例: `/preferences?item=renfonpai`） */
export const PREFERENCES_ITEM_PARAM = "item";

/** アプリの設定画面の特定項目への href（例: `/preferences?item=renfonpai`）。 */
export function preferencesItemHref(anchor: PreferenceAnchor): string {
  return `${PREFERENCES_PATH}?${PREFERENCES_ITEM_PARAM}=${anchor}`;
}
