-- 練習「役の選択」に出題範囲（1翻の役 / 2翻以上の役 / すべて）を足したことに伴う leaderboard_key の付け替え。
-- 範囲を持つ前の出題は「すべて」（all）と同じなので、設定を持たない練習のキー default で積んだ記録を all へ移す。
-- 古いアプリが送る default は、サーバーが開始の入口で all へ読み替える（registry の formerDefaultVariant）。
--
-- 何度流しても同じ結果になる。デプロイのビルド中（このマイグレーションの後、新しいコードが出る前）に
-- 古いコードが default で積んだ記録が残ったときは、同じ文を流し直せばよい。
-- 自己ベストは (user_id, menu_type, leaderboard_key) が主キーなので、同じ人に all の行が既にあれば
-- ランキングと同じ順（score DESC, incorrect_answers ASC, time_taken ASC）で良い方を 1 行だけ残す。
DELETE FROM "challenge_best_scores" AS "d"
USING "challenge_best_scores" AS "a"
WHERE "d"."menu_type" = 'yaku' AND "d"."leaderboard_key" = 'default'
  AND "a"."user_id" = "d"."user_id" AND "a"."menu_type" = 'yaku' AND "a"."leaderboard_key" = 'all'
  AND ("a"."score", -"a"."incorrect_answers", -"a"."time_taken")
    >= ("d"."score", -"d"."incorrect_answers", -"d"."time_taken");
--> statement-breakpoint
DELETE FROM "challenge_best_scores" AS "a"
USING "challenge_best_scores" AS "d"
WHERE "a"."menu_type" = 'yaku' AND "a"."leaderboard_key" = 'all'
  AND "d"."user_id" = "a"."user_id" AND "d"."menu_type" = 'yaku' AND "d"."leaderboard_key" = 'default';
--> statement-breakpoint
UPDATE "challenge_best_scores" SET "leaderboard_key" = 'all'
WHERE "menu_type" = 'yaku' AND "leaderboard_key" = 'default';
--> statement-breakpoint
UPDATE "challenge_results" SET "leaderboard_key" = 'all'
WHERE "menu_type" = 'yaku' AND "leaderboard_key" = 'default';
