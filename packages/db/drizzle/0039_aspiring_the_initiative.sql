CREATE TABLE "fraud_appeals" (
	"id" text PRIMARY KEY NOT NULL,
	"case_id" text NOT NULL,
	"user_id" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"resolution_note" text,
	"resolved_by" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fraud_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"subject_type" text DEFAULT 'conversion' NOT NULL,
	"subject_id" text NOT NULL,
	"user_id" text NOT NULL,
	"offer_id" text,
	"click_id" text,
	"score" integer DEFAULT 0 NOT NULL,
	"band" text DEFAULT 'HOLD' NOT NULL,
	"status" text DEFAULT 'HOLD' NOT NULL,
	"signals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"primary_reason" text DEFAULT '' NOT NULL,
	"decision_reason" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fraud_appeals" ADD CONSTRAINT "fraud_appeals_case_id_fraud_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."fraud_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_appeals" ADD CONSTRAINT "fraud_appeals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_cases" ADD CONSTRAINT "fraud_cases_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_cases" ADD CONSTRAINT "fraud_cases_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fraud_appeals_case" ON "fraud_appeals" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "fraud_appeals_user_created" ON "fraud_appeals" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_appeals_status_created" ON "fraud_appeals" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "fraud_cases_subject_unique" ON "fraud_cases" USING btree ("subject_type","subject_id");--> statement-breakpoint
CREATE INDEX "fraud_cases_user_created" ON "fraud_cases" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_cases_band_status" ON "fraud_cases" USING btree ("band","status");--> statement-breakpoint
CREATE INDEX "fraud_cases_status_created" ON "fraud_cases" USING btree ("status","created_at");