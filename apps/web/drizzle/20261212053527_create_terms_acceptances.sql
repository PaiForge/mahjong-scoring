CREATE TABLE "terms_acceptances" (
	"user_id" uuid NOT NULL,
	"terms_version" varchar(10) NOT NULL,
	"platform" varchar(20),
	"method" varchar(10) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "terms_acceptances_user_id_terms_version_pk" PRIMARY KEY("user_id","terms_version"),
	CONSTRAINT "terms_acceptances_chk_method" CHECK ("terms_acceptances"."method" IN ('explicit', 'deemed')),
	CONSTRAINT "terms_acceptances_chk_platform" CHECK ("terms_acceptances"."platform" IS NULL OR "terms_acceptances"."platform" IN ('web', 'ios', 'android')),
	CONSTRAINT "terms_acceptances_chk_version_format" CHECK ("terms_acceptances"."terms_version" ~ '^\d{4}-\d{2}-\d{2}$')
);
--> statement-breakpoint
ALTER TABLE "terms_acceptances" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- 記録を始める前からの会員に、現行版（2026-12-12）への「みなし同意」（deemed）を入れる。
-- 表と記録を同じマイグレーションで出し、「行が無い会員」の期間を作らない（行が無いと
-- プロフィールの更新とアバターの保存が断られる）。
-- 2026-12-12 の改訂は同意の記録を始めることの開示だけで、義務・禁止・対応は増えない。
-- 規約の「変更後の規約は掲載した時点で効力を生じる」と「利用をもって同意とみなす」に
-- より、既存会員はこの版に同意したとみなす。チェックしていないので explicit にはしない。
-- 初回の記録なので、みなす版は改訂後の版しか無い（改訂前の版で入れると、全員が
-- 現行版の行を持たない）。
-- 版はコードの定数から読まず文字で書く。マイグレーションは「流した時点の事実」の
-- 記録で、後で定数を上げてもこの行の意味は変わらない。
-- 退会した（deleted_at がある）会員と、退会を受け付けた（account_deletions に行がある）
-- 会員は除く。データ削除の工程が済んだ後に行が残るのを防ぐ。
-- platform は記録した場所が無いので NULL。
INSERT INTO "terms_acceptances" ("user_id", "terms_version", "platform", "method")
SELECT p."id", '2026-12-12', NULL, 'deemed'
FROM "profiles" p
WHERE p."deleted_at" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "account_deletions" d WHERE d."user_id" = p."id")
ON CONFLICT ("user_id", "terms_version") DO NOTHING;
