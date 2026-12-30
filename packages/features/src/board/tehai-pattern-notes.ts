import {
  winTypeOf,
  type HaiKindId,
  type MachiHenkaKind,
  type ScoreYakuId,
  type TehaiPatternHit,
  type TehaiPatternKey,
  type TehaiPatternWaitComparison,
} from "@mahjong-scoring/core";

/**
 * 高め・安めの注意書きが指す役
 * 注意書きの役
 *
 * 辞書の ICU の `select`（`tehaiPatterns.patterns.takame-sanshoku-ittsu.name` 等）に
 * そのまま渡す。三色と一通の両方が待ちで割れる手は `both`。役を出し分けない
 * パターンの注意書きも `both` を持つ（辞書がその引数を読まない）。
 */
export type TehaiPatternNoteYaku = "sanshoku" | "ittsu" | "both";

/**
 * 待ちごとの違いを牌で見せる 1 組
 * 注意書きの待ち比較
 *
 * `present` は役が付く（ロンできる）待ち、`absent` は付かない（できない）待ち。
 * `agari` はツモとロンで分かれ方が違うときだけ和了方法を名乗り、同じなら `any`。
 */
export interface TehaiPatternNoteComparison {
  readonly agari: "any" | "tsumo" | "ron";
  readonly yaku: TehaiPatternNoteYaku;
  readonly present: readonly HaiKindId[];
  readonly absent: readonly HaiKindId[];
}

/**
 * 答え合わせに出す手牌パターンの注意書き 1 件
 * 手牌パターンの注意書き
 *
 * 名前と説明は辞書（`tehaiPatterns.patterns.<key>`）が持ち、ここは辞書に渡す引数と、
 * 文では言い切れない「どの待ちで割れるか」だけを持つ。
 */
export interface TehaiPatternNote {
  readonly key: TehaiPatternKey;
  readonly yaku: TehaiPatternNoteYaku;
  /** 別の待ちで何が変わるか。待ち変化（machi-henka）だけが持つ */
  readonly henka?: MachiHenkaKind;
  /** 待ちの間で割れるパターン（聴牌形）だけが持つ。和了形のパターンは空 */
  readonly comparisons: readonly TehaiPatternNoteComparison[];
}

/** 比べた役の群から、辞書の出し分けに使う役を決める */
function noteYakuOf(yaku: readonly ScoreYakuId[]): TehaiPatternNoteYaku {
  if (yaku.includes("SanshokuDoujun")) return "sanshoku";
  if (yaku.includes("Ikkitsuukan")) return "ittsu";
  return "both";
}

const isSameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * 待ち間の比較を、表示する組に直す
 *
 * 同じ役でツモとロンの分かれ方が同じなら 1 組にまとめる（和了方法を名乗らない）。
 * 違うとき（役なしのロンは「付かない」側に入るので、ロンだけ分かれ方が変わる）は
 * 和了方法ごとに残す。
 */
function comparisonsOf(
  comparisons: readonly TehaiPatternWaitComparison[],
): readonly TehaiPatternNoteComparison[] {
  return comparisons.flatMap((comparison): TehaiPatternNoteComparison[] => {
    const twin = comparisons.find(
      (other) =>
        other !== comparison &&
        other.isTsumo !== comparison.isTsumo &&
        isSameList(other.yaku, comparison.yaku) &&
        isSameList(other.present, comparison.present) &&
        isSameList(other.absent, comparison.absent),
    );
    // まとめた組はツモの側に 1 度だけ出す
    if (twin !== undefined && !comparison.isTsumo) return [];
    return [
      {
        agari: twin !== undefined ? "any" : winTypeOf(comparison.isTsumo),
        yaku: noteYakuOf(comparison.yaku),
        present: comparison.present,
        absent: comparison.absent,
      },
    ];
  });
}

/**
 * 手牌パターンの判定結果を、答え合わせの注意書きに直す
 * 手牌パターン注意書き変換
 *
 * 判定（core の `detectAgariTehaiPatterns` / `detectTenpaiTehaiPatterns`）の順のまま
 * 並べる。和了形のパターンは名前と説明だけを出し、採用解釈の面子・候補の比較の
 * 強調はここでは扱わない（面子分解の表の側で見せる想定で、根拠は判定結果が持つ）。
 * 聴牌形のパターンは、どの待ちで役が付き、どの待ちで付かないかを牌で添える。
 *
 * 注意書きは問題の性質で、誤答の原因を言い当てるものではない。正誤で出し分けず、
 * 正解を開示する文脈でだけ出す（回答中に出すと待ち・符の答えを割る）。
 */
export function tehaiPatternNotesOf(
  hits: readonly TehaiPatternHit[],
): readonly TehaiPatternNote[] {
  // 片和了りの手では、ロンできない待ちをロンの役の比較から外す。判定はロンに役が
  // 無い待ちも「その役が付かない待ち」に数えるが、ロンそのものができない牌に
  // 「一盃口が付かない」と添えると、ロンはできるように読める。ロンできないことは
  // 片和了りの注意書きが言う
  const cannotRon = new Set(
    hits.flatMap(({ evidence }) =>
      evidence.kind === "ron-availability" ? evidence.cannotRon : [],
    ),
  );
  return hits.map(({ key, evidence }): TehaiPatternNote => {
    switch (evidence.kind) {
      case "waits": {
        const comparisons = comparisonsOf(
          evidence.comparisons.flatMap((comparison) => {
            if (comparison.isTsumo) return [comparison];
            const absent = comparison.absent.filter(
              (hai) => !cannotRon.has(hai),
            );
            return absent.length > 0 ? [{ ...comparison, absent }] : [];
          }),
        );
        const yakus = new Set(comparisons.map(({ yaku }) => yaku));
        const [only] = yakus;
        return {
          key,
          yaku: yakus.size === 1 && only !== undefined ? only : "both",
          comparisons,
        };
      }
      case "ron-availability":
        return {
          key,
          yaku: "both",
          comparisons: [
            {
              agari: "any",
              yaku: "both",
              present: evidence.canRon,
              absent: evidence.cannotRon,
            },
          ],
        };
      case "machi-henka":
        // 変わる待ちの牌と答えは並べない。すぐ下の関連問題が、その牌で解かせる
        return {
          key,
          yaku: "both",
          henka: evidence.henka.kind,
          comparisons: [],
        };
      case "interpretations":
      case "agari":
      case "chiitoitsu":
        return { key, yaku: "both", comparisons: [] };
    }
  });
}
