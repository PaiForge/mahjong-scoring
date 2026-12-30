import type { HaiKindId } from "@pai-forge/riichi-mahjong";
import type { ScoreYakuId } from "../core/yaku-names";
import type { ScoreQuestion } from "../problem/score/types";
import type { TenpaiScoreQuestion } from "../problem/tenpai-score/types";
import type { FuDetail } from "../score/fu-calculator";
import type {
  MentsuBreakdownCandidate,
  MentsuBreakdownContext,
} from "../score/mentsu-structure";
import type { Tehai } from "@pai-forge/riichi-mahjong";
import type { MachiHenka } from "./machi-henka";

/** 手牌パターンの識別子。将来の辞書・URL にも同じ文字列を使う */
export const TEHAI_PATTERN_KEYS = [
  "machi-nijuu-kaishaku",
  "pinfu-kuzure",
  "kui-pinfu",
  "ron-minkou",
  "shuntsu-koutsu-yomikae",
  "chiitoitsu-ryanpeikou",
  "machi-henka",
  "kata-iipeikou",
  "kata-tanyao",
  "takame-sanshoku-ittsu",
  "kata-agari",
] as const;

/** 手牌パターンキー */
export type TehaiPatternKey = (typeof TEHAI_PATTERN_KEYS)[number];

/**
 * 同じ和了方法で、役のある待ちとない待ちを比べた根拠
 * 待ち役比較
 *
 * yaku は OR。一盃口系は二盃口も含め、上位役への置換を「役が消えた」と扱わない。
 * absent には役なしのロンも含む。牌は親の TenpaiScoreQuestion.waits の agariHai。
 */
export interface TehaiPatternWaitComparison {
  readonly yaku: readonly ScoreYakuId[];
  readonly isTsumo: boolean;
  readonly present: readonly HaiKindId[];
  readonly absent: readonly HaiKindId[];
}

/**
 * 手牌パターンの根拠
 *
 * 候補の key と blocks は面子分解表示と共通。blockIndexes はその候補の blocks の
 * 添字で、理牌済みの解釈内だけで有効。問題全体の牌の添字ではない。
 * 候補間比較は非採用候補も含む。採用解釈の性質とは kind で区別する。
 */
export type TehaiPatternEvidence =
  | {
      readonly kind: "interpretations";
      readonly candidates: readonly MentsuBreakdownCandidate[];
    }
  | {
      readonly kind: "agari";
      readonly candidate: MentsuBreakdownCandidate;
      readonly blockIndexes: readonly number[];
      readonly fuDetails: readonly FuDetail[];
    }
  | {
      readonly kind: "chiitoitsu";
      readonly candidate: MentsuBreakdownCandidate;
      /** 7 種各 2 枚の牌種。4 枚を 2 対子と数えない */
      readonly pairs: readonly HaiKindId[];
    }
  | {
      readonly kind: "machi-henka";
      readonly henka: MachiHenka;
    }
  | {
      readonly kind: "waits";
      readonly comparisons: readonly TehaiPatternWaitComparison[];
    }
  | {
      readonly kind: "ron-availability";
      readonly canRon: readonly HaiKindId[];
      readonly cannotRon: readonly HaiKindId[];
    };

/** 手牌パターンの検出結果。1 問に複数の結果が付く */
export interface TehaiPatternHit {
  readonly key: TehaiPatternKey;
  readonly evidence: TehaiPatternEvidence;
}

/**
 * 和了形の判定が問題から読む項目
 * 和了形パターン判定入力
 *
 * {@link ScoreQuestion} はそのまま渡せる。結果ページの振り返りのように、保存された
 * 出題（手牌・和了の文脈・符の内訳・役満の倍数）しか残っていない場面でも同じ判定を
 * 通せるよう、判定が実際に読む項目だけに絞っている。
 */
export interface AgariTehaiPatternQuestion extends MentsuBreakdownContext {
  readonly tehai: Readonly<Tehai>;
  /** 符の内訳。持たない問題（5 翻以上を保存した出題）では食い平和形を判定できない */
  readonly fuDetails?: ScoreQuestion["fuDetails"];
  readonly answer: Pick<ScoreQuestion["answer"], "yakumanMultiplier">;
}

/**
 * 手牌パターン定義
 *
 * detectAgari に渡す候補は resolveMentsuBreakdowns(question.tehai, question) の結果。
 * 公開の detectAgariTehaiPatterns が同じ問題から一度だけ計算して各定義へ渡す。
 * 判定対象が無い側の関数は省略する。
 */
export interface TehaiPattern {
  readonly key: TehaiPatternKey;
  readonly detectAgari?: (
    question: Readonly<AgariTehaiPatternQuestion>,
    candidates: readonly MentsuBreakdownCandidate[],
  ) => TehaiPatternEvidence | undefined;
  readonly detectTenpai?: (
    question: Readonly<TenpaiScoreQuestion>,
  ) => TehaiPatternEvidence | undefined;
}
