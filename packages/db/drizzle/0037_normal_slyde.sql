CREATE TABLE "admin_audit_log" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text,
	"actor_email" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"target_type" text DEFAULT '' NOT NULL,
	"target_id" text DEFAULT '' NOT NULL,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"user_id" text PRIMARY KEY NOT NULL,
	"role" text DEFAULT 'SUPPORT' NOT NULL,
	"permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer_access_request" (
	"id" text PRIMARY KEY NOT NULL,
	"offer_id" text NOT NULL,
	"publisher_id" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_account" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"company_name" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"skype" text DEFAULT '' NOT NULL,
	"telegram" text DEFAULT '' NOT NULL,
	"traffic_source" text DEFAULT '' NOT NULL,
	"primary_geo" text DEFAULT '' NOT NULL,
	"vertical" text DEFAULT '' NOT NULL,
	"experience" text DEFAULT '' NOT NULL,
	"group" text DEFAULT 'NEW' NOT NULL,
	"risk_score" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"manager_id" text,
	"private_notes" text DEFAULT '' NOT NULL,
	"hold_payout" boolean DEFAULT false NOT NULL,
	"referral_code" text DEFAULT '' NOT NULL,
	"referred_by" text,
	"kyc_status" text DEFAULT 'NOT_SUBMITTED' NOT NULL,
	"kyc_document" text DEFAULT '' NOT NULL,
	"kyc_identity_doc" text DEFAULT '' NOT NULL,
	"kyc_note" text DEFAULT '' NOT NULL,
	"suspended_reason" text DEFAULT '' NOT NULL,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publisher_account_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "publisher_offer_payout" (
	"id" text PRIMARY KEY NOT NULL,
	"publisher_id" text NOT NULL,
	"offer_id" text NOT NULL,
	"payout" double precision NOT NULL,
	"revenue" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "skype" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "telegram" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "billing_type" text DEFAULT 'PREPAID' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "credit_limit" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "manager_id" text;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "status" text DEFAULT 'ACTIVE' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "private_notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "kyc_status" text DEFAULT 'NOT_SUBMITTED' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "kyc_company_doc" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "kyc_identity_doc" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "kyc_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "suspended_reason" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "slug" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "payout_model" text DEFAULT 'CPA' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "advertiser_revenue" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "geos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "os" text DEFAULT 'All' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "carrier" text DEFAULT 'All' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "allowed_traffic" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "prohibited_traffic" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "goals" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "total_cap" integer;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "per_publisher_cap" integer;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "budget" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "schedule_start" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "schedule_end" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "day_parting" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "visibility" text DEFAULT 'PUBLIC' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "status" text DEFAULT 'APPROVED' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "smart_link" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "creatives" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "manager_id" text;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_audit_log" ADD CONSTRAINT "admin_audit_log_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_access_request" ADD CONSTRAINT "offer_access_request_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_access_request" ADD CONSTRAINT "offer_access_request_publisher_id_user_id_fk" FOREIGN KEY ("publisher_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_account" ADD CONSTRAINT "publisher_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_offer_payout" ADD CONSTRAINT "publisher_offer_payout_publisher_id_user_id_fk" FOREIGN KEY ("publisher_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_offer_payout" ADD CONSTRAINT "publisher_offer_payout_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_audit_actor_created" ON "admin_audit_log" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_action_created" ON "admin_audit_log" USING btree ("action","created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_target" ON "admin_audit_log" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE UNIQUE INDEX "offer_access_request_pair" ON "offer_access_request" USING btree ("offer_id","publisher_id");--> statement-breakpoint
CREATE INDEX "offer_access_request_status" ON "offer_access_request" USING btree ("status");--> statement-breakpoint
CREATE INDEX "publisher_account_status" ON "publisher_account" USING btree ("status");--> statement-breakpoint
CREATE INDEX "publisher_account_group" ON "publisher_account" USING btree ("group");--> statement-breakpoint
CREATE INDEX "publisher_account_geo" ON "publisher_account" USING btree ("primary_geo");--> statement-breakpoint
CREATE UNIQUE INDEX "publisher_offer_payout_pair" ON "publisher_offer_payout" USING btree ("publisher_id","offer_id");