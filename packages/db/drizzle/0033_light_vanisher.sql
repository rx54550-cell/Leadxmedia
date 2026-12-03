CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"action" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fraud_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"click_id" text NOT NULL,
	"user_id" text,
	"offer_id" text,
	"reason" text NOT NULL,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "postback_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"click_id" text DEFAULT '' NOT NULL,
	"user_id" text,
	"offer_id" text,
	"raw_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_logs" ADD CONSTRAINT "fraud_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_logs" ADD CONSTRAINT "fraud_logs_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD CONSTRAINT "postback_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD CONSTRAINT "postback_logs_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_user_created" ON "audit_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_action" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "fraud_logs_user_created" ON "fraud_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_logs_offer_ip_created" ON "fraud_logs" USING btree ("offer_id","ip","created_at");--> statement-breakpoint
CREATE INDEX "postback_logs_click_created" ON "postback_logs" USING btree ("click_id","created_at");--> statement-breakpoint
CREATE INDEX "postback_logs_status_created" ON "postback_logs" USING btree ("status","created_at");