ALTER TABLE "cpa_payout_request" ALTER COLUMN "method" SET DEFAULT 'bKash';--> statement-breakpoint
ALTER TABLE "cpa_payout_request" ADD COLUMN "account" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_payout_request" ADD COLUMN "account_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_payout_request" ADD COLUMN "fee" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_payout_request" ADD COLUMN "net_amount" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cpa_payout_request" ADD COLUMN "review_note" text;