import { expect } from "vitest";
import {
  FuroType,
  HaiKind,
  Tacha,
  type CompletedMentsu,
  type HaiKindId,
} from "@pai-forge/riichi-mahjong";

/**
 * 三麻の盤面の検証ヘルパー
 * 三麻盤面検証
 *
 * 生成器ごとの三麻のテストが、同じ条件（卓に無い牌・いない家・できない鳴き）を
 * 同じ判定で見るためのもの。
 *
 * このモジュールはテスト専用。
 */

/** 二萬〜八萬（三麻で使わない牌）か */
export function isManzuChunchan(hai: HaiKindId): boolean {
  return hai >= HaiKind.ManZu2 && hai <= HaiKind.ManZu8;
}

/** 盤面に見えている牌に、二萬〜八萬が無いことを確かめる */
export function expectSanmaHais(hais: readonly HaiKindId[]): void {
  expect(hais.filter(isManzuChunchan)).toEqual([]);
}

/** 副露に、チーと対面からの鳴きが無いことを確かめる */
export function expectSanmaFuro(mentsuList: readonly CompletedMentsu[]): void {
  expect(
    mentsuList.filter(
      ({ furo }) => furo?.type === FuroType.Chi || furo?.from === Tacha.Toimen,
    ),
  ).toEqual([]);
}
