CREATE TABLE "yaku_answer_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"correct" text[] NOT NULL,
	"missed" text[] NOT NULL,
	"wrong" text[] NOT NULL,
	"source" text NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "yaku_answer_records_chk_source" CHECK ("yaku_answer_records"."source" IN ('web', 'ios', 'android')),
	CONSTRAINT "yaku_answer_records_chk_yaku" CHECK (cardinality("yaku_answer_records"."correct") <= 20
        AND cardinality("yaku_answer_records"."missed") <= 20
        AND cardinality("yaku_answer_records"."wrong") <= 20
        AND cardinality("yaku_answer_records"."correct") + cardinality("yaku_answer_records"."missed") + cardinality("yaku_answer_records"."wrong") >= 1
        AND array_to_string("yaku_answer_records"."correct" || "yaku_answer_records"."missed" || "yaku_answer_records"."wrong", ',') ~ '^[A-Za-z][A-Za-z0-9]*(,[A-Za-z][A-Za-z0-9]*)*$')
);
--> statement-breakpoint
ALTER TABLE "yaku_answer_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_yaku_answer_records_user_answered" ON "yaku_answer_records" USING btree ("user_id","answered_at");