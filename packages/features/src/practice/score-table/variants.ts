import {
  MANGAN_MIN_HAN,
  SCORE_RANGES,
  type ScoreTableGeneratorOptions,
} from "@mahjong-scoring/core";
import type { PracticeVariantOf } from "@mahjong-scoring/features/practice-menu-types";

/** バリアントが決める出題の絞り込み（親子・点数帯。ツモ/ロンは常に両方） */
export type ScoreTableVariantOptions = Pick<
  ScoreTableGeneratorOptions,
  "roles" | "ranges"
>;

/**
 * 点数表早引きのバリアント → 出題の絞り込み
 * 点数表バリアント表
 *
 * 軸はレジストリの列挙に固定する（親子 × 点数帯、それと「全部」）。
 * ツモ/ロンは絞らない — ロンとツモは同じセルの表裏で、片方だけ覚える練習は
 * 暗記の単位として不自然なため。「全部」は表の全体を引く完成形。
 *
 * レジストリにバリアントを足すとここが埋まるまでコンパイルエラーになる。
 */
export const SCORE_TABLE_VARIANT_OPTIONS: Readonly<
  Record<PracticeVariantOf<"score-table">, ScoreTableVariantOptions>
> = {
  ko_mangan_plus: { roles: ["ko"], ranges: ["manganPlus"] },
  oya_mangan_plus: { roles: ["oya"], ranges: ["manganPlus"] },
  ko_non_mangan: { roles: ["ko"], ranges: ["nonMangan"] },
  oya_non_mangan: { roles: ["oya"], ranges: ["nonMangan"] },
  all: { roles: ["oya", "ko"], ranges: SCORE_RANGES },
};

/**
 * バリアントとルール設定から点数表早引きの出題条件を組む
 * 点数表出題条件
 *
 * バリアントの絞り込みに加えて、端末ローカルのルール設定（切り上げ満貫）も
 * 出題条件へ反映する。チャレンジ（`isTraining` が false）では、切り上げ満貫の
 * 採否で正解が割れるセル（60符3翻）を出題から落とす（理由は
 * `challenge/rule-boundary.ts`）。
 */
export function scoreTableGeneratorOptions(
  variant: PracticeVariantOf<"score-table">,
  {
    kiriageMangan,
    isTraining,
  }: { readonly kiriageMangan: boolean; readonly isTraining: boolean },
): ScoreTableGeneratorOptions {
  return {
    ...SCORE_TABLE_VARIANT_OPTIONS[variant],
    kiriageMangan,
    excludeKiriageBoundary: !isTraining,
  };
}

/** 遊び方デモの代表値に使う満貫未満のセル（子・ロン・3翻30符） */
const NON_MANGAN_DEMO = { han: 3, fu: 30 } as const;

/** 遊び方デモで提示する出題（ロン固定） */
export interface ScoreTableDemoPrompt {
  readonly isOya: boolean;
  readonly han: number;
  /** 満貫以上の例では符を持たない（点数が符に依存しないため） */
  readonly fu: number | undefined;
}

/**
 * バリアントに合わせた遊び方デモの出題を決める
 * 点数表 遊び方デモの出題
 *
 * 何を見せるかはバリアントの絞り込み（{@link SCORE_TABLE_VARIANT_OPTIONS}）から
 * 導く — 親だけのバリアントでは親、満貫以上だけのバリアントでは符の無い満貫の例。
 * どちらでもないバリアントは代表値（子・ロン・3翻30符）。web とアプリの
 * 遊び方デモが同じ例を出すよう、判定をここに 1 つだけ持つ。
 */
export function scoreTableDemoPromptOf(
  variant: PracticeVariantOf<"score-table">,
): ScoreTableDemoPrompt {
  const { roles, ranges } = SCORE_TABLE_VARIANT_OPTIONS[variant];
  const isOya = roles?.length === 1 && roles[0] === "oya";
  const isManganPlusOnly = ranges?.includes("nonMangan") !== true;
  return isManganPlusOnly
    ? { isOya, han: MANGAN_MIN_HAN, fu: undefined }
    : { isOya, han: NON_MANGAN_DEMO.han, fu: NON_MANGAN_DEMO.fu };
}
