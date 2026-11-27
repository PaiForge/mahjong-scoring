/**
 * 点数レベルの定数
 *
 * drizzle-kit は DB のスキーマ（web の `lib/db/schema.ts`）を CommonJS で読み、
 * ESM 専用のライブラリを解決できない。スキーマの CHECK がこの値を引けるよう、
 * このファイルは import を持たない（`constants.ts` はここから再 export する）。
 */

/**
 * 点数レベル定数
 * 点数レベル
 */
export const ScoreLevel = {
  Normal: "Normal",
  Mangan: "Mangan",
  Haneman: "Haneman",
  Baiman: "Baiman",
  Sanbaiman: "Sanbaiman",
  Yakuman: "Yakuman",
  DoubleYakuman: "DoubleYakuman",
} as const;
