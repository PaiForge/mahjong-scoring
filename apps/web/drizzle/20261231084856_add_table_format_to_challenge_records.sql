-- チャレンジの記録に対局の形式（四麻 / 三麻）の列を足す。2 段階の 1 段目。
-- 既にある記録と、列を知らない古い版のコードが入れる記録は、既定値で四麻になる。
--
-- 自己ベストの主キー (user_id, menu_type, leaderboard_key) はここでは変えない。このマイグレーションは
-- 本番のビルド中に流れ、その間は古い版の ON CONFLICT (user_id, menu_type, leaderboard_key) が動いている。
-- 3 列ちょうどの一意制約を外すと、その文が「一致する一意制約が無い」で失敗し、成績の確定が落ちる。
-- 代わりに 4 列の一意索引を足し、この版のコードは UPSERT の衝突対象をそちらへ移す。
-- 主キーの張り替え（2 段目）は、この版が本番で動き始めてから流す。
DROP INDEX "idx_cbs_ranking";--> statement-breakpoint
DROP INDEX "idx_cr_period_ranking";--> statement-breakpoint
ALTER TABLE "challenge_best_scores" ADD COLUMN "table_format" varchar(10) DEFAULT 'yonma' NOT NULL;--> statement-breakpoint
ALTER TABLE "challenge_results" ADD COLUMN "table_format" varchar(10) DEFAULT 'yonma' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_cbs_board" ON "challenge_best_scores" USING btree ("user_id","menu_type","leaderboard_key","table_format");--> statement-breakpoint
CREATE INDEX "idx_cbs_ranking" ON "challenge_best_scores" USING btree ("menu_type","leaderboard_key","table_format","score","incorrect_answers","time_taken");--> statement-breakpoint
CREATE INDEX "idx_cr_period_ranking" ON "challenge_results" USING btree ("menu_type","leaderboard_key","table_format","created_at","score","incorrect_answers","time_taken");