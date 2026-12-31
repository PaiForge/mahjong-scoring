import { HaiKind, sortHaiCodes } from "@mahjong-scoring/core";
import type {
  HaiKindId,
  SanmaScene,
  ScoreQuestion,
  YakuDetail,
} from "@mahjong-scoring/core";

import { buildDemoTehai } from "./demo-tehai";

/**
 * 遊び方デモの牌姿（純手牌と和了牌、和了方法）
 * デモ牌姿
 */
export interface DemoHand {
  readonly closed: readonly HaiKindId[];
  readonly agariHai: HaiKindId;
  readonly isTsumo: boolean;
}

/**
 * デモ牌姿を定義する
 * デモ牌姿定義
 *
 * 牌は面子ごとに書いてよい。純手牌を理牌して持たせ（sortHaiCodes）、盤面に
 * 直接並べる箇所（練習一覧のバナー等）でも生成した問題と同じ並びにする。
 */
export function defineDemoHand(hand: DemoHand): DemoHand {
  return { ...hand, closed: sortHaiCodes(hand.closed) };
}

/**
 * 面子手のデモ牌姿（234m 567m 345p 678s 55s）
 *
 * 子・門前ツモ・両面待ちで和了した形。平和 + 断么九 + 門前清自摸和が確定する
 * ため、点数即答と満貫以上の点数計算の双方のデモに使える（満貫以上側は
 * ドラと立直を足して5翻にする）。
 */
export const DEMO_MENTSU_HAND = defineDemoHand({
  closed: [
    HaiKind.ManZu2,
    HaiKind.ManZu3,
    HaiKind.ManZu4,
    HaiKind.ManZu5,
    HaiKind.ManZu6,
    HaiKind.ManZu7,
    HaiKind.PinZu3,
    HaiKind.PinZu4,
    HaiKind.PinZu5,
    HaiKind.SouZu6,
    HaiKind.SouZu7,
    HaiKind.SouZu8,
    HaiKind.SouZu5,
    HaiKind.SouZu5,
  ],
  agariHai: HaiKind.PinZu3,
  isTsumo: true,
});

/**
 * 三麻の面子手のデモ牌姿（234p 567p 345s 678s 55s）
 *
 * 三麻では二萬〜八萬を使わないので、{@link DEMO_MENTSU_HAND} をそのまま見せると
 * 三麻に無い牌が並ぶ。同じく子・門前ツモ・両面待ちの形で、牌だけを三麻の卓に
 * あるものに替えている。
 */
export const DEMO_SANMA_HAND = defineDemoHand({
  closed: [
    HaiKind.PinZu2,
    HaiKind.PinZu3,
    HaiKind.PinZu4,
    HaiKind.PinZu5,
    HaiKind.PinZu6,
    HaiKind.PinZu7,
    HaiKind.SouZu3,
    HaiKind.SouZu4,
    HaiKind.SouZu5,
    HaiKind.SouZu6,
    HaiKind.SouZu7,
    HaiKind.SouZu8,
    HaiKind.SouZu5,
    HaiKind.SouZu5,
  ],
  agariHai: HaiKind.PinZu5,
  isTsumo: true,
});

/**
 * 役牌の暗刻を持つ面子手のデモ牌姿（發發發 234m 567m 345p 55s）
 *
 * 子・門前ロン（三筒の両面待ち）で和了した形。符が副底20 + 三元牌の暗刻8 +
 * 門前ロン10 = 38符 → 切り上げて40符、役は役牌（發）の1翻だけで 1翻40符 =
 * 1300点になる。
 *
 * {@link DEMO_MENTSU_HAND} と違って符を自分で積み上げないと点数が出ない形を
 * 選んでいる。あちらは平和で符が20符・30符に固定されるため、符から点数までを
 * 通しで解く出題（30〜50符の昇級試験）のデモにはならない。ロンなのは、
 * ツモだと門前清自摸和が乗って翻数が上がり、符の話が霞むため。
 */
export const DEMO_YAKUHAI_KOUTSU_HAND = defineDemoHand({
  closed: [
    HaiKind.Hatsu,
    HaiKind.Hatsu,
    HaiKind.Hatsu,
    HaiKind.ManZu2,
    HaiKind.ManZu3,
    HaiKind.ManZu4,
    HaiKind.ManZu5,
    HaiKind.ManZu6,
    HaiKind.ManZu7,
    HaiKind.PinZu3,
    HaiKind.PinZu4,
    HaiKind.PinZu5,
    HaiKind.SouZu5,
    HaiKind.SouZu5,
  ],
  agariHai: HaiKind.PinZu3,
  isTsumo: false,
});

/**
 * 七対子のデモ牌姿（22m 55m 33p 77p 44s 88s 中中）
 *
 * 子・ロンで和了した形。七対子だけが成立する（么九牌の対子があるため断么九は
 * 付かず、7つの対子はすべて別の牌）。ロンなのは、ツモだと門前清自摸和が
 * 乗って翻数が上がるため — 七対子の試験は満貫未満の出題に限っており、
 * デモの牌姿もその範囲に収める。
 */
export const DEMO_CHIITOITSU_HAND = defineDemoHand({
  closed: [
    HaiKind.ManZu2,
    HaiKind.ManZu2,
    HaiKind.ManZu5,
    HaiKind.ManZu5,
    HaiKind.PinZu3,
    HaiKind.PinZu3,
    HaiKind.PinZu7,
    HaiKind.PinZu7,
    HaiKind.SouZu4,
    HaiKind.SouZu4,
    HaiKind.SouZu8,
    HaiKind.SouZu8,
    HaiKind.Chun,
    HaiKind.Chun,
  ],
  agariHai: HaiKind.Chun,
  isTsumo: false,
});

/**
 * 遊び方デモ用の出題を組み立てるための指定
 * デモ出題オプション
 *
 * リーチの有無と裏ドラ表示牌は対で決まる。出題はリーチしている手には必ず
 * 裏ドラも出す（盤面に裏ドラが無いリーチの手は実戦にない）ため、
 * `isRiichi` が真なら `uraDoraMarkers` を必須にし、渡し忘れを型で落とす。
 * リーチしていない手は盤面に裏ドラを出さないので持たせない。
 */
export type DemoScoreQuestionOptions = {
  /**
   * ドラ表示牌。`ManZu1` なら二萬がドラで手牌に乗り、`SouZu1` なら二索が
   * ドラで手牌に乗らない。デモで見せたい翻数に合わせて選ぶ。
   */
  readonly doraMarkers: readonly HaiKindId[];
  /** 役一覧を提示する出題形式のときだけ渡す */
  readonly yakuDetails?: readonly YakuDetail[];
  /** 牌姿の差し替え（既定は面子手）。七対子のように別の形を見せる出題が渡す */
  readonly hand?: DemoHand;
  /**
   * 三麻の局面。渡すと盤面に「三麻」の表示と抜きドラが出る。牌姿も三麻の卓にある
   * 牌だけのもの（{@link DEMO_SANMA_HAND} 等）を一緒に渡す
   */
  readonly sanma?: SanmaScene;
} & (
  | {
      readonly isRiichi: true;
      /**
       * 裏ドラ表示牌。デモで見せたい翻数を変えたくないなら、手牌に乗らない
       * 牌を選ぶ
       */
      readonly uraDoraMarkers: readonly HaiKindId[];
    }
  | {
      readonly isRiichi: false;
      readonly uraDoraMarkers?: never;
    }
);

/**
 * 遊び方デモ用の出題を組み立てる
 * デモ出題生成
 *
 * 手牌は {@link buildDemoTehai} で検証する（牌姿を書き間違えると投げる）。
 * 正解（`answer`）と採点に使ったルール設定（`ruleConfig`）は描画に要らない
 * ため持たず、`ScoreQuestion` への型付けはリポジトリのテスト同様
 * `as unknown as` で行う。役の内訳は盤面がそのまま読むので、渡されなければ
 * 空にする（役一覧を提示しない出題形式）。
 */
export function buildDemoScoreQuestion(
  options: DemoScoreQuestionOptions,
): ScoreQuestion {
  const { hand = DEMO_MENTSU_HAND, yakuDetails = [], ...rest } = options;

  // oxlint-disable-next-line typescript/consistent-type-assertions -- 描画専用のデモ出題。正解（answer）とルール設定を持たない形を ScoreQuestion に型付けするための意図的な断定（上の TSDoc 参照）
  return {
    tehai: buildDemoTehai(hand.closed),
    agariHai: hand.agariHai,
    isTsumo: hand.isTsumo,
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    yakuDetails,
    ...rest,
  } as unknown as ScoreQuestion;
}
