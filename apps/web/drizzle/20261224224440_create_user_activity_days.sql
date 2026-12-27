CREATE TABLE "user_activity_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "user_activity_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "user_activity_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_user_activity_days_day" ON "user_activity_days" USING btree ("day");