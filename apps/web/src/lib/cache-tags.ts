import { revalidateTag } from "next/cache";

import {
  recordBoardKey,
  type RecordBoard,
} from "@mahjong-scoring/features/challenge/record-board";

/**
 * ランキングのキャッシュタグ
 * ランキングキャッシュタグ
 *
 * 一覧（`get-leaderboard.ts`）と自分の順位（`user-ranks.ts`）は別々に
 * `unstable_cache` へ載せているが、無効化はまとめて行いたいので同じタグを共有する。
 * 文字列を各所に散らすと片方だけ purge され、順位と一覧が食い違う。
 */
export const LEADERBOARD_CACHE_TAG = "leaderboard";

/**
 * ランキングのキャッシュを作り直す間隔（秒。5 分）
 * ランキング再検証間隔
 *
 * 一覧と自分の順位で揃える。片方だけ変えると、順位表と本人の順位が別々の時点の
 * 集計になる。
 */
export const LEADERBOARD_REVALIDATE_SECONDS = 300;

/**
 * ランキングのキャッシュの破棄
 * ランキングキャッシュ破棄
 *
 * 行に表示名・アバター・公開設定を含むため、それらを書き換えた直後に呼ぶ。
 * 一覧と自分の順位を同じタグで捨て、キャッシュプロファイルの指定もここに
 * 閉じ込める。
 */
export function purgeLeaderboardCache(): void {
  revalidateTag(LEADERBOARD_CACHE_TAG, "max");
}

/**
 * 土俵 1 つ分のランキングのキャッシュタグ
 * 土俵別ランキングキャッシュタグ
 *
 * 一覧と自分の順位のキャッシュは {@link LEADERBOARD_CACHE_TAG} に加えてこの
 * タグも持つ。成績の保存で捨てるのはその土俵の分だけにし、他の土俵の
 * キャッシュを巻き込まない（全土俵を捨てると、挑戦があるたびに全ランキングが
 * キャッシュミスになる）。四麻と三麻も別の土俵なので別のタグになる。
 * 全期間・月間は同じタグで、どちらも同じ保存で変わる。
 */
export function leaderboardBoardCacheTag(board: RecordBoard): string {
  return `${LEADERBOARD_CACHE_TAG}:${recordBoardKey(board)}`;
}

/**
 * 成績を保存した土俵のランキングのキャッシュを破棄する
 * 土俵別ランキングキャッシュ破棄
 *
 * チャレンジを終えてすぐランキングを開いたとき、自分の記録が出ているように
 * する。`{ expire: 0 }` で次の読み込みをキャッシュミスにする —
 * {@link purgeLeaderboardCache} の `"max"` は stale-while-revalidate で、
 * 直後の 1 回は古い一覧を返す（保存の直後に開くのがまさにその 1 回）。
 * `updateTag` はアプリ向け API（Route Handler）からも通る保存の経路では使えない。
 */
export function expireLeaderboardBoardCache(board: RecordBoard): void {
  revalidateTag(leaderboardBoardCacheTag(board), { expire: 0 });
}

/**
 * ネイティブ広告のキャッシュタグ
 * 広告キャッシュタグ
 *
 * 各画面が読む広告（`lib/ads/creatives.ts`）はこのタグで `unstable_cache` に
 * 載る。管理画面の書き込みはすべて `revalidateAdCreatives()` 経由でこのタグを
 * 捨て、静的ページの広告も次のリクエストで入れ替わる。
 */
export const AD_CREATIVES_CACHE_TAG = "ad-creatives";

/**
 * 有料プランの表示価格のキャッシュタグ
 * 表示価格キャッシュタグ
 *
 * 料金ページが読む Stripe の Price（`lib/billing/prices.ts`）はこのタグで
 * `unstable_cache` に載る（1 日）。Dashboard で価格を改定してすぐ反映したい
 * ときに捨てる。管理画面に捨てる操作はまだ無い。
 */
export const PLAN_PRICES_CACHE_TAG = "plan-prices";
