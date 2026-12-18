/**
 * 各強度レベル (0–4) の Tailwind クラス。
 * ヒートマップ強度クラス
 *
 * Level 0 は活動なしの淡色、Level 1–4 は primary カラースケールで濃淡を表現する。
 * 本プロジェクトは `bg-muted`/`bg-primary` トークンを持たないため `surface-*`/`primary-*` を使う。
 *
 * ダーク（`dark:`）では段の向きを裏返す。暗い地の上では「活動が多い = 地から遠い =
 * 明るい」なので、Level 0 を地に沈む `surface-100`、Level 1–4 を `primary-800` →
 * `600` → `500` → `400` と明るくしていく。`primary-*` はダークでも値が変わらない
 * （ロゴと同じ緑）ため、ライトの段をそのまま使うと Level 1 の淡緑が最も目立ってしまう。
 * 棒グラフ（`HeatmapBarChart`）の棒は Level 3 と同じ段に揃える。
 */
export const LEVEL_CLASSES: Readonly<Record<number, string>> = {
  0: "bg-surface-200 dark:bg-surface-100",
  1: "bg-primary-200 dark:bg-primary-800",
  2: "bg-primary-400 dark:bg-primary-600",
  3: "bg-primary-600 dark:bg-primary-500",
  4: "bg-primary-700 dark:bg-primary-400",
};
