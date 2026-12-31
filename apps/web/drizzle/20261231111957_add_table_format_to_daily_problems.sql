-- 本日の問題を四麻と三麻で別々に 1 日 1 問出すため、対局の形式の列を足して主キーに加える。
-- 既にある行と、列を知らない古い版のコードが入れる行は、既定値で四麻になる。
--
-- 1 段で流してよい。このマイグレーションは本番のビルド中に流れ、その間は古い版が動いているが、
-- 本日の問題の INSERT は衝突対象を書かない ON CONFLICT DO NOTHING なので、主キーの列が
-- 増えても失敗しない（自己ベストのように 2 段に分けなくてよい）。
-- 三麻の行が入った後は、この列より前のデプロイへ戻さない。古い版は日付だけで行を引くので、
-- 四麻の代わりに三麻の行を読みうる（その日は「準備中」になる）。
--
-- drizzle-kit の出力から並べ替えた。daily_problems の主キーは名前を引けず出力されないので足し、
-- 参照する側の外部キーを外してから主キーを替える。daily_problems を先に触るのは、解答の記録の
-- トランザクション（daily_problems → daily_problem_answers の順にロックする）と同じ順にして、
-- デッドロックさせないため。
ALTER TABLE "daily_problems" ADD COLUMN "table_format" varchar(10) DEFAULT 'yonma' NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_problem_answers" ADD COLUMN "table_format" varchar(10) DEFAULT 'yonma' NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_problem_answers" DROP CONSTRAINT "daily_problem_answers_day_daily_problems_day_fk";--> statement-breakpoint
ALTER TABLE "daily_problems" DROP CONSTRAINT "daily_problems_pkey";--> statement-breakpoint
ALTER TABLE "daily_problems" ADD CONSTRAINT "daily_problems_pk" PRIMARY KEY("day","table_format");--> statement-breakpoint
ALTER TABLE "daily_problem_answers" DROP CONSTRAINT "daily_problem_answers_user_id_day_pk";--> statement-breakpoint
ALTER TABLE "daily_problem_answers" ADD CONSTRAINT "daily_problem_answers_pk" PRIMARY KEY("user_id","day","table_format");--> statement-breakpoint
ALTER TABLE "daily_problem_answers" ADD CONSTRAINT "daily_problem_answers_problem_fk" FOREIGN KEY ("day","table_format") REFERENCES "public"."daily_problems"("day","table_format") ON DELETE no action ON UPDATE no action;
