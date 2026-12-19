/**
 * 欄ひとつの判定の値の一覧（{@link FieldJudgement}）
 *
 * 判定を記録する表の CHECK もこの一覧から組み立てる。スキーマを読む drizzle-kit は
 * ESM だけの依存を読み込めないので、他のモジュールを import しないこのファイルに置く。
 */
export const FIELD_JUDGEMENTS = ["correct", "incorrect", "notJudged"] as const;

/**
 * 欄ひとつの判定
 * 欄別判定
 *
 * `notJudged` は「採点の対象にしなかった」で、「画面で問わなかった」ではない。
 * 回答フォームは利用者が選んだ翻数で符の欄を出し分けるが、採点の対象かどうかは
 * 正解の区分で決まる。正解が満貫未満なのに 5 翻を選んだ回答は符の欄が無く、
 * 符は `incorrect` になる（正当な誤答）。
 */
export type FieldJudgement = (typeof FIELD_JUDGEMENTS)[number];
