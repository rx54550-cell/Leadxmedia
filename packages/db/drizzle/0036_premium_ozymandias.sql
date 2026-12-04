ALTER TABLE "advertiser_account" ADD COLUMN "country" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "phone" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "advertiser_account" ADD COLUMN "what_to_promote" jsonb DEFAULT '[]'::jsonb NOT NULL;