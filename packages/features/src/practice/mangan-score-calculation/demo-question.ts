import { HaiKind } from "@mahjong-scoring/core";
import {
  DORA_NAME,
  NUKI_DORA_NAME,
} from "@mahjong-scoring/core/core/yaku-names";

import {
  buildDemoScoreQuestion,
  DEMO_SANMA_HAND,
} from "../../board/demo-score-question";

/**
 * 満貫以上の点数計算の遊び方デモの出題
 * 満貫以上点数計算デモ出題
 *
 * 固定例: 立直 + 門前清自摸和 + 断么九 + 平和 + ドラ1 = 5翻（満貫）。
 * 役と翻数が提示され、そこから点数を導く出題形式を示すため、ドラは手牌に乗る
 * 二萬（表示牌は一萬）にして5翻に届かせる。裏ドラ表示牌は出題と同じくリーチの
 * 手なので添えるが、手牌に乗らない一筒（表示牌は九筒）にして翻数を変えない。
 * web とモバイルのデモで共有する。
 */
export const MANGAN_SCORE_CALCULATION_DEMO_QUESTION = buildDemoScoreQuestion({
  doraMarkers: [HaiKind.ManZu1],
  uraDoraMarkers: [HaiKind.PinZu9],
  isRiichi: true,
  yakuDetails: [
    { name: "立直", han: 1 },
    { name: "門前清自摸和", han: 1 },
    { name: "断么九", han: 1 },
    { name: "平和", han: 1 },
    { name: DORA_NAME, han: 1 },
  ],
});

/**
 * 満貫以上の点数計算の遊び方デモの出題（三麻）
 * 満貫以上点数計算デモ出題（三麻）
 *
 * 固定例: 立直 + 門前清自摸和 + 断么九 + 平和 + 抜きドラ1 = 5翻（満貫）。四麻の
 * 固定例のドラを抜きドラに替えて、三麻の卓にある牌で組んだもの。ドラ（二索）も
 * 裏ドラ（一筒）も手牌に乗らない。
 */
export const MANGAN_SCORE_CALCULATION_SANMA_DEMO_QUESTION =
  buildDemoScoreQuestion({
    hand: DEMO_SANMA_HAND,
    sanma: { rule: "tenhou", nukiPeiCount: 1 },
    doraMarkers: [HaiKind.SouZu1],
    uraDoraMarkers: [HaiKind.PinZu9],
    isRiichi: true,
    yakuDetails: [
      { name: "立直", han: 1 },
      { name: "門前清自摸和", han: 1 },
      { name: "断么九", han: 1 },
      { name: "平和", han: 1 },
      { name: NUKI_DORA_NAME, han: 1 },
    ],
  });
