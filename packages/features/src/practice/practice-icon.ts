import type { PracticeMenuType } from "../practice-menu-types";

/**
 * 練習アイコンの図形 1 つ
 *
 * web（`<svg>`）とアプリ（react-native-svg）の両方が同じ形で描けるよう、要素の
 * 種類を矩形・塗りの点・パスの 3 つに絞る。線の太さ・線端・色は描く側の外殻
 * （web の `OutlineIcon`・アプリの `Outline`）が持つ。
 */
export type PracticeIconShape =
  | {
      readonly type: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx: number;
      /** 破線で描く（まだ来ていない牌） */
      readonly dashed?: boolean;
      /** 線ではなく塗りで描く */
      readonly filled?: boolean;
    }
  | {
      /** 塗りの点（牌の面の印・点棒の点） */
      readonly type: "dot";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
    }
  | { readonly type: "path"; readonly d: string };

/**
 * 練習アイコンの描き方
 *
 * - `stroke`: 24 四方・線幅 2 の線画（web の `OutlineIcon` と同じ体裁）
 * - `belt`: 段級位の帯（`BeltIcon`）。昇級試験はどれも帯で表し、試験ごとに
 *   絵を分けない — 試験は「段級位を取りに行くもの」として一目で読めることを
 *   優先し、どの級の試験かは隣の名前が持つ
 */
export type PracticeIcon =
  | { readonly kind: "stroke"; readonly shapes: readonly PracticeIconShape[] }
  | { readonly kind: "belt" };

/** 破線の間隔。線幅 2 で 20px 前後に縮めても点の列に潰れない幅 */
export const PRACTICE_ICON_DASH = "2 2.4";

const tile = (
  x: number,
  y: number,
  width: number,
  height: number,
  options: { readonly dashed?: boolean } = {},
): PracticeIconShape => ({
  type: "rect",
  x,
  y,
  width,
  height,
  rx: 1.5,
  ...options,
});

const dot = (cx: number, cy: number, r = 1.3): PracticeIconShape => ({
  type: "dot",
  cx,
  cy,
  r,
});

const stroke = (...shapes: readonly PracticeIconShape[]): PracticeIcon => ({
  kind: "stroke",
  shapes,
});

const BELT: PracticeIcon = { kind: "belt" };

/**
 * 練習ごとのアイコン
 * 練習アイコン
 *
 * 練習一覧のカードとマイレコードの練習の選択で、練習を名前と並べて絵でも
 * 示す。絵文字は使わない — 絵文字は OS が描くので、同じ練習が iOS・Android・
 * ブラウザごとに違う絵になり、テーマの色も大きさの指定も効かない。線画なら
 * `currentColor`（アプリは `color`）で色を外から与えられる。
 *
 * 絵は練習で「何を見て何を答えるか」から取る（牌を描く練習は牌の枚数で
 * 雀頭・面子を描き分ける）。`Record` で全練習種別を要求するので、レジストリに
 * 練習を足すとここが型エラーで知らせる。
 */
export const PRACTICE_ICONS: Readonly<Record<PracticeMenuType, PracticeIcon>> =
  {
    // 同じ牌 2 枚（対子）
    jantou_fu: stroke(
      tile(4, 5, 7, 14),
      tile(13, 5, 7, 14),
      dot(7.5, 12),
      dot(16.5, 12),
    ),
    // 2 枚と、破線の「来る 1 枚」
    machi_fu: stroke(
      tile(2, 6, 6, 12),
      tile(9, 6, 6, 12),
      tile(16, 6, 6, 12, { dashed: true }),
      dot(5, 12, 1.1),
      dot(12, 12, 1.1),
    ),
    // 同じ牌 3 枚（刻子）
    mentsu_fu: stroke(
      tile(2, 6, 6, 12),
      tile(9, 6, 6, 12),
      tile(16, 6, 6, 12),
      dot(5, 12, 1.1),
      dot(12, 12, 1.1),
      dot(19, 12, 1.1),
    ),
    // 上に面子の 3 枚、下に雀頭の 2 枚
    mentsu_jantou_fu: stroke(
      tile(2.5, 2.5, 5, 8),
      tile(9.5, 2.5, 5, 8),
      tile(16.5, 2.5, 5, 8),
      tile(6, 13.5, 5, 8),
      tile(13, 13.5, 5, 8),
    ),
    // Σ（符を足し合わせる）
    total_fu: stroke({ type: "path", d: "M17 5H7l6 7-6 7h10" }),
    // 牌に ✓（役が成立する）
    yaku: stroke(tile(3, 4, 10, 15), { type: "path", d: "M13 15l3 3 6-7" }),
    // 値札（役に付く翻数）
    yaku_han: stroke(
      { type: "path", d: "M3 12V4a1 1 0 011-1h8l9 9-9 9-9-9z" },
      dot(7.5, 7.5),
    ),
    // 数え線（翻を数える）
    han_count: stroke({
      type: "path",
      d: "M6 5v14M10 5v14M14 5v14M18 5v14M3 16l18-8",
    }),
    // 表の 1 マスを引く
    score_table: stroke(
      { type: "rect", x: 3, y: 4, width: 18, height: 16, rx: 2 },
      { type: "path", d: "M3 9.5h18M3 15h18M9 4v16M15 4v16" },
      { type: "rect", x: 15, y: 15, width: 6, height: 5, rx: 0, filled: true },
    ),
    // 点棒 1 本
    score_calculation: stroke(
      { type: "rect", x: 2, y: 9, width: 20, height: 6, rx: 3 },
      dot(12, 12),
    ),
    // 点棒が重なる（大きな点）
    mangan_score_calculation: stroke(
      { type: "rect", x: 2, y: 13, width: 20, height: 6, rx: 3 },
      { type: "rect", x: 2, y: 5, width: 20, height: 6, rx: 3 },
      dot(9, 8, 1.1),
      dot(15, 8, 1.1),
      dot(9, 16, 1.1),
      dot(15, 16, 1.1),
    ),
    mangan_exam: BELT,
    fu_exam: BELT,
    chiitoitsu_exam: BELT,
    pinfu_exam: BELT,
    fu_score_exam: BELT,
    score_exam: BELT,
  };
