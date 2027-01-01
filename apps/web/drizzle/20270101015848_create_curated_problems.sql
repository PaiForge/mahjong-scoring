CREATE TABLE "curated_problems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_curated_problems_problem_id" UNIQUE("problem_id"),
	CONSTRAINT "curated_problems_chk_note_length" CHECK (char_length("curated_problems"."note") <= 2000)
);
--> statement-breakpoint
ALTER TABLE "curated_problems" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "curated_problems" ADD CONSTRAINT "curated_problems_problem_id_practice_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."practice_problems"("id") ON DELETE restrict ON UPDATE no action;