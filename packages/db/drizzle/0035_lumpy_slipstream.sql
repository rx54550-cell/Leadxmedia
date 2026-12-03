CREATE TABLE "advertiser_account" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"company_name" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL,
	"domain" text DEFAULT '' NOT NULL,
	"domain_token" text NOT NULL,
	"domain_verified_at" timestamp with time zone,
	"domain_checked_at" timestamp with time zone,
	"domain_last_error" text,
	"balance" double precision DEFAULT 0 NOT NULL,
	"escrow" double precision DEFAULT 0 NOT NULL,
	"low_balance_notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "advertiser_account_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "advertiser_activity" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"amount" double precision,
	"campaign_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_campaign" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"offer_id" text,
	"name" text NOT NULL,
	"vertical" text DEFAULT 'General' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"allowed_traffic" text DEFAULT '' NOT NULL,
	"disallowed_traffic" text DEFAULT '' NOT NULL,
	"payout_type" text DEFAULT 'CPL' NOT NULL,
	"base_payout" double precision DEFAULT 0 NOT NULL,
	"geo_payouts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_geos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"device" text DEFAULT 'All' NOT NULL,
	"os" text DEFAULT 'All' NOT NULL,
	"daily_cap" integer,
	"total_cap" integer,
	"total_budget" double precision DEFAULT 0 NOT NULL,
	"spent" double precision DEFAULT 0 NOT NULL,
	"escrow_held" double precision DEFAULT 0 NOT NULL,
	"landing_url" text DEFAULT '' NOT NULL,
	"backup_landing_url" text DEFAULT '' NOT NULL,
	"postback_url" text DEFAULT '' NOT NULL,
	"secret_key" text NOT NULL,
	"status" text DEFAULT 'PENDING_REVIEW' NOT NULL,
	"review_note" text,
	"terms_accepted_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"live_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_creative" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"campaign_id" text,
	"draft_key" text NOT NULL,
	"slot" text NOT NULL,
	"filename" text NOT NULL,
	"mime" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_invoice" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"number" text NOT NULL,
	"amount" double precision NOT NULL,
	"method" text NOT NULL,
	"txn_id" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "advertiser_invoice_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "advertiser_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount" double precision NOT NULL,
	"balance_after" double precision NOT NULL,
	"escrow_after" double precision NOT NULL,
	"campaign_id" text,
	"invoice_id" text,
	"reference" text,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_postback_test" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"campaign_id" text,
	"url" text NOT NULL,
	"secret" text NOT NULL,
	"ok" boolean DEFAULT false NOT NULL,
	"response_status" integer,
	"response_body" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_publisher_agreement" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"publisher_id" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"private_payout" double precision,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "advertiser_reversal" (
	"id" text PRIMARY KEY NOT NULL,
	"advertiser_id" text NOT NULL,
	"campaign_id" text,
	"conversion_id" text NOT NULL,
	"amount" double precision NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "advertiser_reversal_conversion_id_unique" UNIQUE("conversion_id")
);
--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD CONSTRAINT "advertiser_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_activity" ADD CONSTRAINT "advertiser_activity_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_activity" ADD CONSTRAINT "advertiser_activity_campaign_id_advertiser_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."advertiser_campaign"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_campaign" ADD CONSTRAINT "advertiser_campaign_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_campaign" ADD CONSTRAINT "advertiser_campaign_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_creative" ADD CONSTRAINT "advertiser_creative_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_creative" ADD CONSTRAINT "advertiser_creative_campaign_id_advertiser_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."advertiser_campaign"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_invoice" ADD CONSTRAINT "advertiser_invoice_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_ledger" ADD CONSTRAINT "advertiser_ledger_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_ledger" ADD CONSTRAINT "advertiser_ledger_campaign_id_advertiser_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."advertiser_campaign"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_postback_test" ADD CONSTRAINT "advertiser_postback_test_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_postback_test" ADD CONSTRAINT "advertiser_postback_test_campaign_id_advertiser_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."advertiser_campaign"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_publisher_agreement" ADD CONSTRAINT "advertiser_publisher_agreement_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_publisher_agreement" ADD CONSTRAINT "advertiser_publisher_agreement_publisher_id_user_id_fk" FOREIGN KEY ("publisher_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_reversal" ADD CONSTRAINT "advertiser_reversal_advertiser_id_user_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_reversal" ADD CONSTRAINT "advertiser_reversal_campaign_id_advertiser_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."advertiser_campaign"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advertiser_reversal" ADD CONSTRAINT "advertiser_reversal_conversion_id_cpa_conversion_id_fk" FOREIGN KEY ("conversion_id") REFERENCES "public"."cpa_conversion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "advertiser_account_domain" ON "advertiser_account" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "advertiser_activity_advertiser_created" ON "advertiser_activity" USING btree ("advertiser_id","created_at");--> statement-breakpoint
CREATE INDEX "advertiser_campaign_advertiser_created" ON "advertiser_campaign" USING btree ("advertiser_id","created_at");--> statement-breakpoint
CREATE INDEX "advertiser_campaign_status" ON "advertiser_campaign" USING btree ("status");--> statement-breakpoint
CREATE INDEX "advertiser_campaign_offer" ON "advertiser_campaign" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "advertiser_creative_draft" ON "advertiser_creative" USING btree ("draft_key");--> statement-breakpoint
CREATE INDEX "advertiser_creative_campaign" ON "advertiser_creative" USING btree ("campaign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "advertiser_creative_draft_slot" ON "advertiser_creative" USING btree ("draft_key","slot");--> statement-breakpoint
CREATE INDEX "advertiser_invoice_advertiser_created" ON "advertiser_invoice" USING btree ("advertiser_id","created_at");--> statement-breakpoint
CREATE INDEX "advertiser_ledger_advertiser_created" ON "advertiser_ledger" USING btree ("advertiser_id","created_at");--> statement-breakpoint
CREATE INDEX "advertiser_ledger_campaign" ON "advertiser_ledger" USING btree ("campaign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "advertiser_ledger_reference" ON "advertiser_ledger" USING btree ("advertiser_id","reference") WHERE reference is not null;--> statement-breakpoint
CREATE INDEX "advertiser_postback_test_advertiser_created" ON "advertiser_postback_test" USING btree ("advertiser_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "advertiser_publisher_agreement_pair" ON "advertiser_publisher_agreement" USING btree ("advertiser_id","publisher_id");--> statement-breakpoint
CREATE INDEX "advertiser_publisher_agreement_advertiser" ON "advertiser_publisher_agreement" USING btree ("advertiser_id","updated_at");--> statement-breakpoint
CREATE INDEX "advertiser_reversal_advertiser_created" ON "advertiser_reversal" USING btree ("advertiser_id","created_at");