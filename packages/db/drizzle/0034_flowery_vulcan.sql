CREATE TABLE "callback_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"phone" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faqs" (
	"id" text PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "landing_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"offer_id" text,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "landing_pages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text DEFAULT 'system' NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer_bookmarks" (
	"user_id" text NOT NULL,
	"offer_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offer_bookmarks_user_id_offer_id_pk" PRIMARY KEY("user_id","offer_id")
);
--> statement-breakpoint
CREATE TABLE "publisher_api_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"prefix" text NOT NULL,
	"hash" text NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publisher_api_keys_hash_unique" UNIQUE("hash")
);
--> statement-breakpoint
CREATE TABLE "publisher_links" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"offer_id" text NOT NULL,
	"short_code" text,
	"traffic_source" text,
	"creative" text,
	"landing_page" text,
	"sub1" text,
	"sub2" text,
	"sub3" text,
	"sub4" text,
	"sub5" text,
	"clicks" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publisher_links_short_code_unique" UNIQUE("short_code")
);
--> statement-breakpoint
CREATE TABLE "publisher_lockers" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"template" text DEFAULT 'clean' NOT NULL,
	"unlock_condition" text DEFAULT 'Complete 1 Offer' NOT NULL,
	"locked_url" text,
	"unlock_duration" text DEFAULT '24h' NOT NULL,
	"video_url" text,
	"overlay_text" text DEFAULT '' NOT NULL,
	"points_per_dollar" double precision DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_postbacks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text DEFAULT 'Global Postback' NOT NULL,
	"url" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_referrals" (
	"id" text PRIMARY KEY NOT NULL,
	"referrer_user_id" text NOT NULL,
	"referred_user_id" text NOT NULL,
	"earnings" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publisher_referrals_referred_user_id_unique" UNIQUE("referred_user_id")
);
--> statement-breakpoint
CREATE TABLE "publisher_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"timezone" text DEFAULT 'Asia/Dhaka' NOT NULL,
	"kyc_status" text DEFAULT 'NOT_SUBMITTED' NOT NULL,
	"kyc_document" text,
	"payout_method" text,
	"payout_account" text,
	"payout_account_name" text,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"daily_report" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_webhook_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"webhook_id" text NOT NULL,
	"event" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"response_status" integer,
	"response_body" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_webhooks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"url" text NOT NULL,
	"secret" text NOT NULL,
	"events" text[] DEFAULT ARRAY['conversion']::text[] NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "smart_links" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "smart_links_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'Open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "sub1" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "sub2" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "sub3" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "sub4" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "sub5" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "traffic_source" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "creative" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "landing_page" text;--> statement-breakpoint
ALTER TABLE "cpa_click" ADD COLUMN "link_id" text;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "category" text DEFAULT 'General' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "is_top" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "is_trending" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_offer" ADD COLUMN "is_approved" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD COLUMN "url" text;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD COLUMN "response_status" integer;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD COLUMN "response_body" text;--> statement-breakpoint
ALTER TABLE "postback_logs" ADD COLUMN "source" text DEFAULT 'advertiser' NOT NULL;--> statement-breakpoint
ALTER TABLE "callback_requests" ADD CONSTRAINT "callback_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "landing_pages" ADD CONSTRAINT "landing_pages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "landing_pages" ADD CONSTRAINT "landing_pages_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_bookmarks" ADD CONSTRAINT "offer_bookmarks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_bookmarks" ADD CONSTRAINT "offer_bookmarks_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_api_keys" ADD CONSTRAINT "publisher_api_keys_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_links" ADD CONSTRAINT "publisher_links_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_links" ADD CONSTRAINT "publisher_links_offer_id_cpa_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."cpa_offer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_lockers" ADD CONSTRAINT "publisher_lockers_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_postbacks" ADD CONSTRAINT "publisher_postbacks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_referrals" ADD CONSTRAINT "publisher_referrals_referrer_user_id_user_id_fk" FOREIGN KEY ("referrer_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_referrals" ADD CONSTRAINT "publisher_referrals_referred_user_id_user_id_fk" FOREIGN KEY ("referred_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_settings" ADD CONSTRAINT "publisher_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_webhook_logs" ADD CONSTRAINT "publisher_webhook_logs_webhook_id_publisher_webhooks_id_fk" FOREIGN KEY ("webhook_id") REFERENCES "public"."publisher_webhooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publisher_webhooks" ADD CONSTRAINT "publisher_webhooks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "smart_links" ADD CONSTRAINT "smart_links_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "callback_requests_user_created" ON "callback_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "faqs_order" ON "faqs" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "landing_pages_user_created" ON "landing_pages" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_created" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "publisher_api_keys_user" ON "publisher_api_keys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "publisher_links_user_created" ON "publisher_links" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "publisher_links_offer" ON "publisher_links" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "publisher_links_short" ON "publisher_links" USING btree ("short_code");--> statement-breakpoint
CREATE INDEX "publisher_lockers_user_created" ON "publisher_lockers" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "publisher_postbacks_user" ON "publisher_postbacks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "publisher_referrals_referrer" ON "publisher_referrals" USING btree ("referrer_user_id","created_at");--> statement-breakpoint
CREATE INDEX "publisher_webhook_logs_webhook" ON "publisher_webhook_logs" USING btree ("webhook_id","created_at");--> statement-breakpoint
CREATE INDEX "publisher_webhooks_user" ON "publisher_webhooks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "smart_links_user_created" ON "smart_links" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "support_tickets_user_created" ON "support_tickets" USING btree ("user_id","created_at");