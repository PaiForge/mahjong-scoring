-- 自己ベストの主キーに対局の形式を加える。2 段階の 2 段目。
-- これで同じ人の同じ練習に、四麻と三麻の自己ベストを 1 行ずつ持てる。
--
-- 前提: 1 段目（add_table_format_to_challenge_records）を含む版が本番で動いていること。
-- 1 段目と同じデプロイで流すと、ビルド中に動いている古い版の
-- ON CONFLICT (user_id, menu_type, leaderboard_key) に合う一意制約が無くなり、新しい版に
-- 切り替わるまで成績の確定が失敗する。1 段目の版の UPSERT は 4 列を対象にするので、
-- 一意索引から主キーに替わっても動き続ける。
-- 流した後は、1 段目より前のデプロイへ戻さない（同じ理由で成績の確定が失敗する）。
DROP INDEX "uq_cbs_board";--> statement-breakpoint
ALTER TABLE "challenge_best_scores" DROP CONSTRAINT "challenge_best_scores_user_id_menu_type_leaderboard_key_pk";--> statement-breakpoint
ALTER TABLE "challenge_best_scores" ADD CONSTRAINT "challenge_best_scores_pk" PRIMARY KEY("user_id","menu_type","leaderboard_key","table_format");