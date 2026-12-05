import { MentsuType, compareNumbers } from "@mahjong-scoring/core";
import type {
  MentsuBreakdownCandidate,
  TehaiPatternHit,
  TehaiPatternKey,
} from "@mahjong-scoring/core";

/**
 * 待ちの形（辞書の ICU の `select` に渡す値）
 *
 * 待ちの形を決められない解釈は `other`（辞書は「待ち」とだけ言う）。
 */
export type TehaiPatternEmphasisWait =
  "ryanmen" | "kanchan" | "penchan" | "shanpon" | "tanki" | "other";

/**
 * 表示中の解釈について、手牌パターンごとに添える一言の中身
 * 強調の一言
 *
 * - `wait` — この解釈の待ちの形と待ち符（解釈を切り替えると変わる）
 * - `koutsu` — この解釈の刻子の数（解釈を切り替えると変わる）
 * - `rows` — 表の色の付いた行がこのパターンの根拠
 */
export type TehaiPatternEmphasisDetail =
  | {
      readonly kind: "wait";
      readonly wait: TehaiPatternEmphasisWait;
      readonly fu: number;
    }
  | { readonly kind: "koutsu"; readonly count: number }
  | { readonly kind: "rows" };

/** 面子分解の表に添える、手牌パターン 1 件ぶんの行 */
export interface TehaiPatternEmphasisLine {
  readonly key: TehaiPatternKey;
  readonly detail: TehaiPatternEmphasisDetail;
}

/** 面子分解の表の強調 */
export interface TehaiPatternEmphasis {
  readonly lines: readonly TehaiPatternEmphasisLine[];
  /** 色を付ける行（表示中の解釈の `breakdown.blocks` の添字）。昇順で重複なし */
  readonly rowIndexes: readonly number[];
}

const NO_EMPHASIS: TehaiPatternEmphasis = { lines: [], rowIndexes: [] };

const WAIT_OF: Readonly<
  Record<
    NonNullable<MentsuBreakdownCandidate["machiType"]>,
    TehaiPatternEmphasisWait
  >
> = {
  Ryanmen: "ryanmen",
  Kanchan: "kanchan",
  Penchan: "penchan",
  Shanpon: "shanpon",
  Tanki: "tanki",
};

/**
 * 手牌パターンの根拠を、面子分解の表（表示中の解釈 1 つ）の強調に直す
 * 手牌パターン強調変換
 *
 * 根拠の種類で見せ方が違う。
 *
 * - 解釈の間で割れるパターン（待ちの取り方で符が変わる形・順子にも刻子にも取れる形）は、
 *   表示中の解釈の待ち・刻子の数を一言で添える。解釈の切り替えと一緒に変わるので、
 *   切り替えて見比べれば何が割れているかが読める
 * - 採用解釈の性質のパターン（平和にならない順子手・ロンで明刻になる形）は、根拠の行に
 *   色を付ける。行の添字はその解釈の中でしか意味を持たないので、表示中の解釈が
 *   根拠の解釈と違うときは何も出さない
 * - 全部の行が根拠になるパターン（食い平和形）と、面子の表に根拠が無いパターン
 *   （七対子にも取れる二盃口）は出さない。色を付ける行を選べず、名前と説明は
 *   答え合わせの注意書きが既に出している
 *
 * @param shown - 表示中の解釈。分解を持たない手（undefined）では強調も無い
 */
export function tehaiPatternEmphasisOf(
  hits: readonly TehaiPatternHit[],
  shown: MentsuBreakdownCandidate | undefined,
): TehaiPatternEmphasis {
  if (shown === undefined) return NO_EMPHASIS;

  const lines: TehaiPatternEmphasisLine[] = [];
  const rowIndexes = new Set<number>();
  for (const { key, evidence } of hits) {
    if (evidence.kind === "interpretations") {
      if (key === "machi-nijuu-kaishaku") {
        lines.push({
          key,
          detail: {
            kind: "wait",
            wait:
              shown.machiType === undefined
                ? "other"
                : WAIT_OF[shown.machiType],
            fu: shown.machiFu,
          },
        });
      } else if (key === "shuntsu-koutsu-yomikae") {
        lines.push({
          key,
          detail: {
            kind: "koutsu",
            count: shown.breakdown.fourMentsu.filter(
              (row) => row.mentsu.type === MentsuType.Koutsu,
            ).length,
          },
        });
      }
    } else if (
      evidence.kind === "agari" &&
      evidence.candidate.key === shown.key &&
      evidence.blockIndexes.length > 0 &&
      evidence.blockIndexes.length < shown.breakdown.blocks.length
    ) {
      lines.push({ key, detail: { kind: "rows" } });
      for (const index of evidence.blockIndexes) rowIndexes.add(index);
    }
  }
  return {
    lines,
    rowIndexes: [...rowIndexes].sort(compareNumbers),
  };
}
