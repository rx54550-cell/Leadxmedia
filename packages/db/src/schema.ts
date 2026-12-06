import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Raw file bytes (founder creatives). ponytail: files live in Postgres, move to object storage past a few GB. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

/* ------------------------------------------------------------------ auth (Better Auth) */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  /** Set only by a completed password reset: proof of the inbox that a verification link can't give, since
   * anyone can ask for a link to be sent to an address they registered first. Gates WORKSPACE_CREATORS. */
  addressProvenAt: ts("address_proven_at"),
  /** CPA network role. Every Better Auth sign-up starts as a publisher (the earning side). */
  role: text("role").$type<CpaRole>().notNull().default("PUBLISHER"),
  /** Publisher wallet, in major currency units (USD). Credited by approved conversions. */
  balance: doublePrecision("balance").notNull().default(0),
  /** Lifetime approved earnings, never reduced by payouts. */
  totalEarned: doublePrecision("total_earned").notNull().default(0),
  createdAt: created(),
  updatedAt: updated(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("session_user").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: updated(),
  },
  // social sign-in looks accounts up by provider and provider account id on every login
  (t) => [index("account_user").on(t.userId), index("account_provider").on(t.providerId, t.accountId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("verification_identifier").on(t.identifier)],
);

export const twoFactor = pgTable("two_factor", {
  id: text("id").primaryKey(),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  verified: boolean("verified").default(true),
  failedVerificationCount: integer("failed_verification_count").default(0),
  lockedUntil: ts("locked_until"),
});

/* ------------------------------------------------------------------ tenancy */

export type Role = "owner" | "admin" | "finance" | "viewer";

export const workspace = pgTable("workspace", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  plan: text("plan").notNull().default("free"),
  billingCustomerId: text("billing_customer_id"),
  billingSubscriptionId: text("billing_subscription_id"),
  /** Stripe status of the plan subscription (trialing, active, past_due, canceled, ...), set by the platform webhook. */
  billingStatus: text("billing_status"),
  /** When a scheduled cancellation ends the plan. */
  billingCancelAt: ts("billing_cancel_at"),
  /** How the paid plan is billed, from the Stripe price: month, or year at 2 months free. */
  billingInterval: text("billing_interval").$type<"month" | "year">(),
  /** Where the business is billed, for India GST: abroad (no GST), in_home (CGST+SGST) or in_other (IGST). */
  billingRegion: text("billing_region").$type<"abroad" | "in_home" | "in_other">(),
  trialEndsAt: ts("trial_ends_at"),
  /** AI spend this month in micro-dollars (Cloud cap); resets when aiMonth changes. */
  aiMonth: text("ai_month"),
  aiSpentMicros: integer("ai_spent_micros").notNull().default(0),
  createdAt: created(),
});

export const member = pgTable(
  "member",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<Role>().notNull(),
    createdAt: created(),
  },
  // the primary key serves workspace lookups; member_user serves "my programs" on every page
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index("member_user").on(t.userId)],
);

export const invitation = pgTable("invitation", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspace.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").$type<Role>().notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
  acceptedAt: ts("accepted_at"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

export const apiKey = pgTable("api_key", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspace.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  hash: text("hash").notNull().unique(),
  scopes: text("scopes").array().notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  lastUsedAt: ts("last_used_at"),
  revokedAt: ts("revoked_at"),
  createdAt: created(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    actorType: text("actor_type").$type<"user" | "api_key" | "system" | "ai" | "partner">().notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    data: jsonb("data").$type<Record<string, unknown>>(),
    createdAt: created(),
  },
  (t) => [index("audit_ws_created").on(t.workspaceId, t.createdAt), index("audit_created").on(t.createdAt)],
);

/* ------------------------------------------------------------------ billing connection */

export const billingConnection = pgTable(
  "billing_connection",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    provider: text("provider")
      .$type<"stripe" | "paddle" | "lemonsqueezy" | "polar" | "chargebee" | "dodo" | "paypal" | "wise">()
      .notNull(),
    mode: text("mode").$type<"oauth" | "api_key">().notNull(),
    accountId: text("account_id"),
    /** AES-GCM encrypted secret (API key or OAuth access token). */
    secretEnc: text("secret_enc"),
    webhookSecretEnc: text("webhook_secret_enc"),
    webhookEndpointId: text("webhook_endpoint_id"),
    livemode: boolean("livemode").notNull().default(false),
    lastEventAt: ts("last_event_at"),
    importedAt: ts("imported_at"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("billing_conn_ws_provider").on(t.workspaceId, t.provider)],
);

/** Processed provider events, for idempotent webhook handling. */
export const processedEvent = pgTable(
  "processed_event",
  {
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    workspaceId: text("workspace_id").notNull(),
    type: text("type").notNull(),
    processedAt: created(),
  },
  // scoped by workspace: API conversion ids are chosen by each tenant and must not collide across tenants
  (t) => [primaryKey({ columns: [t.workspaceId, t.provider, t.eventId] })],
);

/**
 * A charge or payment id that pays an invoice, from Stripe's invoice_payment.paid. Kept when it arrives
 * before the invoice's commission so refunds and disputes on that charge still map back.
 */
/**
 * A paid invoice with no partner yet. Stripe may deliver invoice.paid before the checkout session that
 * carries the click id; when a referral appears for the customer the payment is booked from here.
 * Kept for two days.
 */
export const parkedPayment = pgTable(
  "parked_payment",
  {
    workspaceId: text("workspace_id").notNull(),
    provider: text("provider").notNull(),
    paymentId: text("payment_id").notNull(),
    customerId: text("customer_id").notNull(),
    event: jsonb("event").$type<Record<string, unknown>>().notNull(),
    test: boolean("test").notNull().default(false),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.provider, t.paymentId] }),
    index("parked_payment_customer").on(t.workspaceId, t.customerId),
  ],
);

export const chargeLink = pgTable(
  "charge_link",
  {
    workspaceId: text("workspace_id").notNull(),
    provider: text("provider").notNull(),
    paymentId: text("payment_id").notNull(),
    chargeId: text("charge_id").notNull(),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.provider, t.chargeId] }),
    index("charge_link_payment").on(t.paymentId),
  ],
);

export const billingPrice = pgTable(
  "billing_price",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalId: text("external_id").notNull(),
    productName: text("product_name").notNull(),
    unitAmount: integer("unit_amount"),
    currency: text("currency").notNull(),
    interval: text("interval"),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("billing_price_ext").on(t.workspaceId, t.externalId)],
);

/** Paying customers imported from the billing provider (used by the recruiter and analytics). */
export const billingCustomer = pgTable(
  "billing_customer",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalId: text("external_id").notNull(),
    email: text("email"),
    name: text("name"),
    lifetimeValue: integer("lifetime_value").notNull().default(0),
    currency: text("currency").notNull().default("usd"),
    activeSubscription: boolean("active_subscription").notNull().default(false),
    customerSince: ts("customer_since"),
    metadata: jsonb("metadata").$type<Record<string, string>>(),
  },
  (t) => [uniqueIndex("billing_customer_ext").on(t.workspaceId, t.externalId)],
);

/* ------------------------------------------------------------------ programs */

export type CommissionType = "percent" | "fixed";
export type CommissionDuration = "once" | "months" | "lifetime";

export interface Brand {
  logoUrl?: string | null;
  color: string;
  accent?: string;
  headline?: string;
  description?: string;
  fontFamily?: string;
}

/** Vertical categories available to LeadXMedia CPA offers. */
export const PROGRAM_CATEGORIES = [
  "E-commerce Offer",
  "Finance / Loan Offer",
  "Health / Nutra Offer",
  "Gaming Offer",
  "Mobile App Install Offer",
  "Lead Gen Offer",
  "Sweepstakes Offer",
  "Gambling",
  "Other",
] as const;
export type ProgramCategory = (typeof PROGRAM_CATEGORIES)[number];

export interface ApplicationQuestion {
  id: string;
  label: string;
  type: "text" | "textarea" | "url" | "select" | "multi" | "checkbox";
  required: boolean;
  /** Choices for "select" (one) and "multi" (any number). */
  options?: string[];
}

export interface AutoApproveRules {
  enabled: boolean;
  /** Only auto approve when the fraud score at signup is below this. */
  maxRiskScore: number;
  requireWebsite: boolean;
  blockedCountries: string[];
  allowedEmailDomains: string[];
}

export interface DoubleSided {
  enabled: boolean;
  /** Discount for the referred customer, as a Stripe coupon id or a percent. */
  percentOff: number;
  durationMonths: number;
  stripeCouponId?: string | null;
}

/** A rate for one billing price or product. `id` is the provider's price or product id. */
export interface ProductRate {
  id: string;
  /** What the founder and partners see, e.g. "Pro, $49/month". */
  label: string;
  type: CommissionType;
  /** Basis points for percent, minor units of the program currency for fixed. */
  value: number;
}

export const program = pgTable(
  "program",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    websiteUrl: text("website_url").notNull(),
    currency: text("currency").notNull().default("usd"),
    commissionType: text("commission_type").$type<CommissionType>().notNull().default("percent"),
    /** Percent as basis points (3000 = 30%) or fixed amount in minor units. */
    commissionValue: integer("commission_value").notNull().default(3000),
    commissionDuration: text("commission_duration").$type<CommissionDuration>().notNull().default("months"),
    commissionMonths: integer("commission_months").notNull().default(12),
    /** After the first commissionMonths, keep paying this rate for life (same unit as commissionValue). null = stop. */
    commissionAfterValue: integer("commission_after_value"),
    /** Per-product rates; a payment for a listed price or product earns that rate instead of the tier or program rate. */
    productRates: jsonb("product_rates").$type<ProductRate[]>().notNull().default([]),
    cookieDays: integer("cookie_days").notNull().default(60),
    attributionModel: text("attribution_model")
      .$type<"first_click" | "last_click">()
      .notNull()
      .default("last_click"),
    holdDays: integer("hold_days").notNull().default(30),
    minPayout: integer("min_payout").notNull().default(5000),
    payoutSchedule: text("payout_schedule")
      .$type<"manual" | "monthly" | "weekly">()
      .notNull()
      .default("monthly"),
    payoutMethods: text("payout_methods")
      .array()
      .notNull()
      .default(sql`ARRAY['stripe','paypal','wise']::text[]`),
    leadCommission: integer("lead_commission").notNull().default(0),
    referralParam: text("referral_param").notNull().default("via"),
    visibility: text("visibility").$type<"public" | "private" | "invite_only">().notNull().default("public"),
    customDomain: text("custom_domain"),
    customDomainVerifiedAt: ts("custom_domain_verified_at"),
    brand: jsonb("brand").$type<Brand>().notNull(),
    applicationQuestions: jsonb("application_questions").$type<ApplicationQuestion[]>().notNull().default([]),
    autoApprove: jsonb("auto_approve").$type<AutoApproveRules>().notNull(),
    doubleSided: jsonb("double_sided").$type<DoubleSided>().notNull(),
    fraudHoldScore: integer("fraud_hold_score").notNull().default(70),
    /** Hold sales from signups the browser script reported until a checkout carries the click or the founder approves one. */
    holdBrowserLeads: boolean("hold_browser_leads").notNull().default(false),
    terms: text("terms"),
    /** Where partners' replies to program emails go; empty = the workspace owner's email. */
    replyTo: text("reply_to"),
    designRationale: jsonb("design_rationale").$type<Record<string, string>>(),
    installVerifiedAt: ts("install_verified_at"),
    autopilotEnabled: boolean("autopilot_enabled").notNull().default(true),
    autopilotMode: text("autopilot_mode").$type<"suggest" | "act">().notNull().default("suggest"),
    /** Opt-in listing in the partner marketplace (/network). */
    listedInNetwork: boolean("listed_in_network").notNull().default(false),
    /** Marketplace category (one of PROGRAM_CATEGORIES). */
    category: text("category").$type<ProgramCategory>(),
    /** Two-tier: a recruiter earns this share of each sub-partner commission (basis points, 0 = off). */
    overrideRate: integer("override_rate").notNull().default(0),
    /** Payout batches above this total (minor units) need a fresh 2FA code. */
    payoutTwoFactorAbove: integer("payout_two_factor_above").notNull().default(100000),
    /** Last self-billed invoice number handed out (OP-00001...). Bumped in the approval transaction. */
    payoutSeq: integer("payout_seq").notNull().default(0),
    createdAt: created(),
  },
  // one program per verified custom domain: a second tenant can't verify (and take over) a domain already in use
  (t) => [
    uniqueIndex("program_custom_domain_verified")
      .on(t.customDomain)
      .where(sql`custom_domain_verified_at is not null`),
  ],
);

export const partnerGroup = pgTable(
  "partner_group",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    rank: integer("rank").notNull().default(0),
    commissionType: text("commission_type").$type<CommissionType>(),
    commissionValue: integer("commission_value"),
    /** Auto promote into this tier when the partner's attributed revenue (minor units) reaches this. */
    promoteAtRevenue: integer("promote_at_revenue"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: created(),
  },
  // target of partner (group_id, program_id) → partner_group (id, program_id), added in SQL (0002):
  // a partner can only be put in a tier of its own program
  (t) => [uniqueIndex("partner_group_id_program").on(t.id, t.programId)],
);

/* ------------------------------------------------------------------ LeadX CPA offers */

export const OFFER_CATEGORIES = ["E-commerce Offer", "Finance / Loan Offer", "Health / Nutra Offer", "Gaming Offer", "Mobile App Install Offer", "Lead Gen Offer", "Sweepstakes Offer", "Gambling", "Other"] as const;
export type OfferCategory = (typeof OFFER_CATEGORIES)[number];
export type OfferPayoutType = "CPL" | "CPA" | "CPI";

export const offer = pgTable("offer", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").$type<OfferCategory>().notNull(),
  payoutType: text("payout_type").$type<OfferPayoutType>().notNull(),
  payoutAmount: integer("payout_amount").notNull(),
  currency: text("currency").notNull().default("usd"),
  geos: text("geos").array().notNull().default(sql`ARRAY[]::text[]`),
  trackingUrl: text("tracking_url").notNull(),
  postbackUrl: text("postback_url"),
  description: text("description").notNull().default(""),
  status: text("status").$type<"active" | "paused">().notNull().default("paused"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("offer_workspace_status").on(t.workspaceId, t.status), index("offer_category").on(t.category)]);

/* ------------------------------------------------------------------ partners */

export type PartnerStatus = "pending" | "approved" | "rejected" | "paused" | "banned";

export const partner = pgTable(
  "partner",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    website: text("website"),
    /** A photo shown in place of the initials. Only the demo's sample partners set it today. */
    avatarUrl: text("avatar_url"),
    country: text("country"),
    status: text("status").$type<PartnerStatus>().notNull().default("pending"),
    groupId: text("group_id").references(() => partnerGroup.id, { onDelete: "set null" }),
    code: text("code").notNull(),
    /** The partner's id in the tool they were imported from, so that tool's customer files can point at them. */
    externalId: text("external_id"),
    answers: jsonb("answers").$type<Record<string, string>>().notNull().default({}),
    source: text("source")
      .$type<"application" | "invite" | "recruiter" | "import" | "api">()
      .notNull()
      .default("application"),
    payoutMethod: text("payout_method").$type<"stripe" | "paypal" | "wise" | "manual">(),
    paypalEmail: text("paypal_email"),
    /** The partner's email choices. Approvals and payouts always send. */
    emailCommissions: boolean("email_commissions").notNull().default(true),
    emailMessages: boolean("email_messages").notNull().default(true),
    wiseEmail: text("wise_email"),
    stripeAccountId: text("stripe_account_id"),
    stripePayoutsEnabled: boolean("stripe_payouts_enabled").notNull().default(false),
    taxFormType: text("tax_form_type").$type<"w9" | "w8ben" | "w8bene" | "none">(),
    taxFormStatus: text("tax_form_status")
      .$type<"missing" | "submitted" | "verified">()
      .notNull()
      .default("missing"),
    /** Encrypted tax identifier (only when collected in-app, not via Stripe). */
    taxIdEnc: text("tax_id_enc"),
    taxLegalName: text("tax_legal_name"),
    taxAddress: text("tax_address"),
    vatId: text("vat_id"),
    riskScore: integer("risk_score").notNull().default(0),
    /** Per-partner override of the commission rate (basis points, or minor units for fixed programs). */
    commissionOverride: integer("commission_override"),
    /** Two-tier: the partner whose recruit link brought this partner in. FK (recruited_by, program_id) →
     * partner (id, program_id) is added in SQL (0004), so a recruiter is always in the same program. */
    recruitedBy: text("recruited_by"),
    vatValid: boolean("vat_valid"),
    vatCheckedAt: ts("vat_checked_at"),
    signupIpHash: text("signup_ip_hash"),
    notes: text("notes"),
    lastActiveAt: ts("last_active_at"),
    approvedAt: ts("approved_at"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("partner_program_email").on(t.programId, t.email),
    uniqueIndex("partner_program_code").on(t.programId, t.code),
    index("partner_ws").on(t.workspaceId),
    index("partner_email").on(t.email),
    index("partner_user").on(t.userId),
    // click path and attribution look codes up case-insensitively
    index("partner_program_lower_code").on(t.programId, sql`lower(${t.code})`),
    index("partner_program_status").on(t.programId, t.status),
    index("partner_program_external").on(t.programId, t.externalId).where(sql`external_id is not null`),
    index("partner_recruited_by").on(t.recruitedBy).where(sql`recruited_by is not null`),
    uniqueIndex("partner_id_program").on(t.id, t.programId),
  ],
);

export const link = pgTable(
  "link",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    // unique per program: redirects look a key up under its program's slug
    key: text("key").notNull(),
    destination: text("destination").notNull(),
    subId: text("sub_id"),
    label: text("label"),
    createdAt: created(),
  },
  (t) => [index("link_partner").on(t.partnerId), uniqueIndex("link_program_key").on(t.programId, t.key)],
);

export const promoCode = pgTable(
  "promo_code",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    externalId: text("external_id"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("promo_program_code").on(t.programId, t.code),
    index("promo_program_lower_code").on(t.programId, sql`lower(${t.code})`),
  ],
);

/* ------------------------------------------------------------------ tracking */

export const click = pgTable(
  "click",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    offerId: text("offer_id").references(() => offer.id, { onDelete: "set null" }),
    linkId: text("link_id"),
    visitorId: text("visitor_id").notNull(),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    referrer: text("referrer"),
    landingUrl: text("landing_url"),
    country: text("country"),
    subId: text("sub_id"),
    utm: jsonb("utm").$type<Record<string, string>>(),
    isBot: boolean("is_bot").notNull().default(false),
    createdAt: created(),
  },
  // the program/partner indexes also INCLUDE (is_bot[, partner_id]) in SQL so counts are index-only scans
  (t) => [
    index("click_program_created_cov").on(t.programId, t.createdAt),
    index("click_partner_created_cov").on(t.partnerId, t.createdAt),
    index("click_visitor_created").on(t.visitorId, t.createdAt),
    index("click_link_created").on(t.linkId, t.createdAt).where(sql`link_id is not null`),
  ],
);

/** Daily click counts per partner, kept exact by statement triggers on `click` (migration 0002). */
export const clickDaily = pgTable(
  "click_daily",
  {
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    /** UTC day */
    day: date("day", { mode: "string" }).notNull(),
    /** human clicks (is_bot = false) */
    clicks: integer("clicks").notNull().default(0),
    bots: integer("bots").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.programId, t.day, t.partnerId] }),
    index("click_daily_partner").on(t.partnerId, t.day),
  ],
);

export type ReferralStatus = "lead" | "trialing" | "active" | "canceled" | "refunded";

export const referral = pgTable(
  "referral",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    clickId: text("click_id"),
    visitorId: text("visitor_id"),
    email: text("email"),
    name: text("name"),
    externalCustomerId: text("external_customer_id"),
    externalSubscriptionId: text("external_subscription_id"),
    via: text("via")
      .$type<"link" | "coupon" | "metadata" | "manual" | "api" | "import">()
      .notNull()
      .default("link"),
    status: text("status").$type<ReferralStatus>().notNull().default("lead"),
    /** Reported by the browser script and not yet confirmed by a checkout carrying its click: sales are held. */
    browserLead: boolean("browser_lead").notNull().default(false),
    /** When a checkout or the founder confirmed a browser-reported signup; it is never flagged again. */
    browserConfirmedAt: ts("browser_confirmed_at"),
    ipHash: text("ip_hash"),
    mrr: integer("mrr").notNull().default(0),
    revenue: integer("revenue").notNull().default(0),
    paidInvoices: integer("paid_invoices").notNull().default(0),
    /** Created from Stripe test-mode (or other sandbox) events. */
    test: boolean("test").notNull().default(false),
    convertedAt: ts("converted_at"),
    canceledAt: ts("canceled_at"),
    createdAt: created(),
  },
  (t) => [
    index("referral_program_created").on(t.programId, t.createdAt),
    // INCLUDE (revenue) in SQL: per-partner lifetime totals are index-only
    index("referral_partner_converted").on(t.partnerId, t.convertedAt),
    uniqueIndex("referral_program_customer").on(t.programId, t.externalCustomerId),
    index("referral_program_converted").on(t.programId, t.convertedAt).where(sql`converted_at is not null`),
    index("referral_program_status").on(t.programId, t.status),
    index("referral_program_lower_email").on(t.programId, sql`lower(${t.email})`),
    index("referral_click").on(t.clickId).where(sql`click_id is not null`),
  ],
);

/* ------------------------------------------------------------------ money */

export type CommissionStatus = "pending" | "approved" | "held" | "paid" | "reversed";

export const commission = pgTable(
  "commission",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    referralId: text("referral_id").references(() => referral.id, { onDelete: "set null" }),
    kind: text("kind").$type<"sale" | "lead" | "bounty" | "bonus" | "adjustment" | "override">().notNull(),
    /** Override rows: the sub-partner commission this one was earned on. */
    parentId: text("parent_id"),
    /** Idempotency key, e.g. "stripe:in_123" or "bounty:cmp_1:prt_2". */
    sourceKey: text("source_key").notNull(),
    saleAmount: integer("sale_amount").notNull().default(0),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    /**
     * Minor units of this row's currency × fxRate = minor units of the program's currency, for the founder's
     * reports. 1 when they match; from the provider's own figures or the ECB rate otherwise; null until known.
     */
    fxRate: doublePrecision("fx_rate"),
    /**
     * A fixed commission on a sale paid in another currency: what the customer was charged, in their own
     * currency. The row itself is in the program's currency, so refunds take their ratio from this.
     */
    chargedAmount: integer("charged_amount"),
    status: text("status").$type<CommissionStatus>().notNull().default("pending"),
    holdUntil: ts("hold_until"),
    heldReason: text("held_reason"),
    campaignId: text("campaign_id"),
    payoutId: text("payout_id"),
    externalChargeId: text("external_charge_id"),
    description: text("description"),
    test: boolean("test").notNull().default(false),
    createdAt: created(),
    updatedAt: updated(),
  },
  // the created/status indexes also INCLUDE the money columns in SQL so dashboard sums are index-only
  (t) => [
    // text_pattern_ops so `source_key like 'refund:<id>:%'` uses the index under any collation
    uniqueIndex("commission_program_source_key").on(t.programId, t.sourceKey.op("text_pattern_ops")),
    index("commission_program_created_cov").on(t.programId, t.createdAt),
    index("commission_ws_created").on(t.workspaceId, t.createdAt),
    index("commission_partner_created").on(t.partnerId, t.createdAt),
    index("commission_program_status").on(t.programId, t.status),
    index("commission_charge").on(t.externalChargeId),
    index("commission_pending_hold").on(t.holdUntil).where(sql`status = 'pending'`),
    index("commission_payout").on(t.payoutId).where(sql`payout_id is not null`),
    index("commission_parent").on(t.parentId).where(sql`parent_id is not null`),
    // rows still waiting for an exchange rate (the worker fills them)
    index("commission_fx_unknown").on(t.createdAt).where(sql`fx_rate is null`),
  ],
);

export type PayoutStatus = "awaiting_approval" | "processing" | "paid" | "failed" | "canceled";

export const payout = pgTable(
  "payout",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    method: text("method").$type<"stripe" | "paypal" | "wise" | "manual">().notNull(),
    status: text("status").$type<PayoutStatus>().notNull().default("awaiting_approval"),
    externalId: text("external_id"),
    failureReason: text("failure_reason"),
    requestedBy: text("requested_by"),
    approvedBy: text("approved_by"),
    approvedAt: ts("approved_at"),
    paidAt: ts("paid_at"),
    periodStart: ts("period_start"),
    periodEnd: ts("period_end"),
    invoiceNumber: text("invoice_number"),
    /** Pays test-mode commissions only. Always manual, so no money moves. */
    test: boolean("test").notNull().default(false),
    createdAt: created(),
  },
  (t) => [
    // INCLUDE (amount) in SQL
    index("payout_program_status_paid").on(t.programId, t.status, t.paidAt),
    index("payout_partner").on(t.partnerId),
  ],
);

/* ------------------------------------------------------------------ growth */

export interface CampaignRule {
  kind: "boost" | "bounty" | "contest";
  /** boost: multiply commission (e.g. 2 = double). */
  multiplier?: number;
  /** boost: only invoices for these intervals (month/year). */
  intervals?: string[];
  /** bounty trigger and fixed reward (minor units). */
  trigger?: "signup" | "first_sale" | "revenue_milestone" | "post";
  reward?: number;
  milestone?: number;
  /** contest: prizes (minor units) by rank, metric to rank by. */
  prizes?: number[];
  metric?: "revenue" | "referrals" | "clicks";
  groupIds?: string[];
}

export const campaign = pgTable("campaign", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => program.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  rule: jsonb("rule").$type<CampaignRule>().notNull(),
  status: text("status").$type<"draft" | "active" | "ended">().notNull().default("draft"),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at"),
  prompt: text("prompt"),
  settledAt: ts("settled_at"),
  createdAt: created(),
});

export const bountySubmission = pgTable("bounty_submission", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id")
    .notNull()
    .references(() => campaign.id, { onDelete: "cascade" }),
  partnerId: text("partner_id")
    .notNull()
    .references(() => partner.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  note: text("note"),
  status: text("status").$type<"pending" | "approved" | "rejected">().notNull().default("pending"),
  createdAt: created(),
});

/** Every AI or automation action, with what it changed and how to undo it. */
export const agentAction = pgTable(
  "agent_action",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    source: text("source")
      .$type<"autopilot" | "recruiter" | "fraud" | "designer" | "campaign" | "assistant">()
      .notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    status: text("status")
      .$type<"suggested" | "applied" | "undone" | "dismissed">()
      .notNull()
      .default("suggested"),
    targetType: text("target_type"),
    targetId: text("target_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    undo: jsonb("undo").$type<Record<string, unknown>>(),
    impact: integer("impact"),
    runId: text("run_id"),
    appliedAt: ts("applied_at"),
    createdAt: created(),
  },
  (t) => [
    index("agent_action_program").on(t.programId, t.createdAt),
    index("agent_action_program_status").on(t.programId, t.status),
  ],
);

export const prospect = pgTable(
  "prospect",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    source: text("source").$type<"customer" | "creator" | "manual">().notNull(),
    name: text("name").notNull(),
    email: text("email"),
    url: text("url"),
    reason: text("reason").notNull(),
    score: integer("score").notNull().default(50),
    inviteSubject: text("invite_subject"),
    inviteBody: text("invite_body"),
    status: text("status")
      .$type<"new" | "approved" | "sent" | "followed_up" | "joined" | "dismissed">()
      .notNull()
      .default("new"),
    sentAt: ts("sent_at"),
    followUpAt: ts("follow_up_at"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("prospect_program_email").on(t.programId, t.email)],
);

export const contentAsset = pgTable("content_asset", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => program.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"swipe" | "social" | "email" | "comparison" | "banner">().notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  meta: jsonb("meta").$type<Record<string, unknown>>(),
  generatedBy: text("generated_by").$type<"ai" | "template" | "user">().notNull().default("template"),
  sourceHash: text("source_hash"),
  createdAt: created(),
});

export const resource = pgTable("resource", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => program.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  /** Uploaded file, served at /api/resources/<id>; null for plain links. */
  fileName: text("file_name"),
  fileType: text("file_type"),
  fileData: bytea("file_data"),
  createdAt: created(),
});

export const message = pgTable(
  "message",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    /** Null partnerId = announcement to all partners. */
    partnerId: text("partner_id").references(() => partner.id, { onDelete: "cascade" }),
    fromPartner: boolean("from_partner").notNull().default(false),
    authorId: text("author_id"),
    subject: text("subject"),
    body: text("body").notNull(),
    readAt: ts("read_at"),
    createdAt: created(),
  },
  (t) => [index("message_program_partner").on(t.programId, t.partnerId, t.createdAt)],
);

export const fraudFlag = pgTable(
  "fraud_flag",
  {
    id: text("id").primaryKey(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partner.id, { onDelete: "cascade" }),
    referralId: text("referral_id"),
    signal: text("signal").notNull(),
    score: integer("score").notNull(),
    detail: text("detail").notNull(),
    resolution: text("resolution").$type<"open" | "dismissed" | "confirmed">().notNull().default("open"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("fraud_flag_unique").on(t.partnerId, t.signal, t.referralId),
    index("fraud_flag_program_resolution").on(t.programId, t.resolution),
  ],
);

/* ------------------------------------------------------------------ CPA leads and payout requests */

export const cpaLead = pgTable("cpa_lead", {
  id: text("id").primaryKey(),
  offerId: text("offer_id").notNull().references(() => offer.id, { onDelete: "cascade" }),
  partnerId: text("partner_id").notNull().references(() => partner.id, { onDelete: "cascade" }),
  clickId: text("click_id").notNull(),
  transactionId: text("transaction_id").notNull(),
  status: text("status").$type<"pending" | "approved" | "rejected">().notNull().default("pending"),
  payoutAmount: integer("payout_amount").notNull(),
  currency: text("currency").notNull().default("usd"),
  createdAt: created(),
}, (t) => [uniqueIndex("cpa_lead_offer_transaction").on(t.offerId, t.transactionId), index("cpa_lead_partner_created").on(t.partnerId, t.createdAt)]);

export const payoutRequest = pgTable("payout_request", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  partnerId: text("partner_id").notNull().references(() => partner.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("usd"),
  method: text("method").notNull().default("manual"),
  destination: text("destination"),
  status: text("status").$type<"pending" | "approved" | "rejected" | "paid">().notNull().default("pending"),
  adminNote: text("admin_note"),
  createdAt: created(),
  reviewedAt: ts("reviewed_at"),
}, (t) => [index("payout_request_partner_created").on(t.partnerId, t.createdAt), index("payout_request_workspace_status").on(t.workspaceId, t.status)]);

/* ------------------------------------------------------------------ platform */

export const webhookEndpoint = pgTable("webhook_endpoint", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspace.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  kind: text("kind").$type<"webhook" | "slack" | "discord">().notNull().default("webhook"),
  secret: text("secret").notNull(),
  events: text("events").array().notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: created(),
});

export const webhookDelivery = pgTable(
  "webhook_delivery",
  {
    id: text("id").primaryKey(),
    endpointId: text("endpoint_id")
      .notNull()
      .references(() => webhookEndpoint.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status").$type<"pending" | "succeeded" | "failed">().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    responseStatus: integer("response_status"),
    lastError: text("last_error"),
    createdAt: created(),
  },
  (t) => [
    index("delivery_endpoint").on(t.endpointId, t.createdAt),
    index("delivery_failed").on(t.createdAt).where(sql`status = 'failed'`),
  ],
);

export const reportSubscription = pgTable("report_subscription", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => program.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  frequency: text("frequency").$type<"weekly" | "monthly">().notNull().default("weekly"),
  lastSentAt: ts("last_sent_at"),
  createdAt: created(),
});

export const savedView = pgTable("saved_view", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => program.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  table: text("table").notNull(),
  name: text("name").notNull(),
  query: text("query").notNull(),
  createdAt: created(),
});

/** Postgres-backed job queue (SELECT ... FOR UPDATE SKIP LOCKED). */
export const job = pgTable(
  "job",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    runAt: ts("run_at").notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(8),
    lockedAt: ts("locked_at"),
    doneAt: ts("done_at"),
    /** Dead letter: set when the last attempt failed. Kept for inspection, never retried automatically. */
    failedAt: ts("failed_at"),
    lastError: text("last_error"),
    dedupeKey: text("dedupe_key").unique(),
    createdAt: created(),
  },
  (t) => [
    index("job_due").on(t.runAt).where(sql`done_at is null and failed_at is null`),
    index("job_done").on(t.doneAt).where(sql`done_at is not null`),
    index("job_failed").on(t.failedAt).where(sql`failed_at is not null`),
  ],
);

/** Shared fixed-window rate limit counters (UNLOGGED in SQL: losing them on a crash is fine). Keys are hashed. */
export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: ts("reset_at").notNull(),
  },
  (t) => [index("rate_limit_reset").on(t.resetAt)],
);

export const kvStore = pgTable("kv", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: updated(),
});

/** Outgoing events, kept for the API/CLI event stream (`leadxmedia listen`). */
export const eventLog = pgTable(
  "event_log",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    createdAt: created(),
  },
  (t) => [index("event_log_ws").on(t.workspaceId, t.id)],
);

/**
 * Every email the app sent, for support ("I never got the reset email"): who, what, when and what the
 * mail provider reported back (Amazon SES delivery, bounce and complaint notices). Bodies are never stored,
 * since sign-in and reset emails carry live links. Kept 30 days (pruneJobs).
 */
export const emailLog = pgTable(
  "email_log",
  {
    id: text("id").primaryKey(),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    programId: text("program_id").references(() => program.id, { onDelete: "set null" }),
    /** The provider's message id (SES: the id in its SMTP "250 Ok" reply), to match its notices. */
    messageId: text("message_id"),
    status: text("status")
      .$type<"sent" | "delivered" | "bounced" | "complained" | "failed" | "not_sent">()
      .notNull(),
    detail: text("detail"),
    /**
     * A copy of the email for the admin's preview, with every link and token removed (see safePreview
     * in the app's email.ts). Never the email as sent: nobody can sign in or reset a password from it.
     */
    preview: text("preview"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("email_log_created").on(t.createdAt),
    index("email_log_to_created").on(t.to, t.createdAt),
    index("email_log_message").on(t.messageId).where(sql`message_id is not null`),
  ],
);

/* ------------------------------------------------------------------ CPA network (publisher dashboard) */

export const CPA_ROLES = ["ADMIN", "PUBLISHER", "ADVERTISER"] as const;
export type CpaRole = (typeof CPA_ROLES)[number];

export const CPA_DEVICES = ["iOS", "Android", "Desktop", "All"] as const;
export type CpaDevice = (typeof CPA_DEVICES)[number];

export const CPA_OFFER_TYPES = ["Mobile App", "SOI", "DOI", "CPS"] as const;
export type CpaOfferType = (typeof CPA_OFFER_TYPES)[number];

export const CPA_CONVERSION_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type CpaConversionStatus = (typeof CPA_CONVERSION_STATUSES)[number];

/** Methods shown on the publisher payout page (Bangladesh-first wallets + international). */
export const CPA_PAYOUT_METHODS = [
  "bKash",
  "Nagad",
  "Rocket",
  "Upay",
  "Tap",
  "Payoneer",
  "Binance",
  "Wise",
  "Perfect Money",
  "Payeer",
] as const;
export type CpaPayoutMethod = (typeof CPA_PAYOUT_METHODS)[number];

export const CPA_PAYOUT_STATUSES = ["PENDING", "APPROVED", "PAID", "REJECTED"] as const;
export type CpaPayoutStatus = (typeof CPA_PAYOUT_STATUSES)[number];

/* ------------------------------------------------------------------ admin console (Phase 1) */

/** Staff roles for the admin console. ADMIN_EMAILS owners are always SUPER_ADMIN. */
export const ADMIN_CONSOLE_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "FINANCE",
  "SUPPORT",
  "AFFILIATE_MANAGER",
  "ADVERTISER_MANAGER",
] as const;
export type AdminConsoleRole = (typeof ADMIN_CONSOLE_ROLES)[number];

export const ADMIN_ACCOUNT_STATUSES = ["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"] as const;
export type AdminAccountStatus = (typeof ADMIN_ACCOUNT_STATUSES)[number];

export const PUBLISHER_GROUPS = ["NEW", "TRUSTED", "VIP", "RISKY", "BLACKLISTED"] as const;
export type PublisherGroup = (typeof PUBLISHER_GROUPS)[number];

export const OFFER_PAYOUT_MODELS = ["CPA", "CPL", "CPI", "CPS", "CPC", "REVSHARE", "HYBRID"] as const;
export type OfferPayoutModel = (typeof OFFER_PAYOUT_MODELS)[number];

export const OFFER_STATUSES = ["DRAFT", "PENDING", "APPROVED", "PAUSED", "ARCHIVED", "REJECTED"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const OFFER_VISIBILITIES = ["PUBLIC", "PRIVATE", "REQUEST"] as const;
export type OfferVisibility = (typeof OFFER_VISIBILITIES)[number];

/** One conversion goal inside an offer. `payout` is what the publisher earns, `revenue` what the advertiser pays. */
export type OfferGoal = { name: string; payout: number; revenue: number };
/** A banner, landing page or email swipe attached to an offer. */
export type OfferCreative = { type: "BANNER" | "LANDING" | "EMAIL"; name: string; url: string };

/** A network offer: what a publisher sends traffic to and what it pays per conversion. */
export const cpaOffer = pgTable(
  "cpa_offer",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Major units (USD), e.g. 1.45. */
    payout: doublePrecision("payout").notNull(),
    /** Daily conversion cap. Null means uncapped. */
    cap: integer("cap"),
    /** ISO 3166-1 alpha-2, or "All". */
    country: text("country").notNull().default("All"),
    device: text("device").$type<CpaDevice>().notNull().default("All"),
    type: text("type").$type<CpaOfferType>().notNull().default("SOI"),
    advertiserName: text("advertiser_name").notNull(),
    advertiserId: text("advertiser_id"),
    /** Offer category shown in the publisher browse filters. */
    category: text("category").notNull().default("General"),
    /** Curated placements. */
    isTop: boolean("is_top").notNull().default(false),
    isTrending: boolean("is_trending").notNull().default(false),
    isApproved: boolean("is_approved").notNull().default(true),
    /** Where the click is forwarded, with the click id appended as subId. */
    trackingUrl: text("tracking_url").notNull(),
    /** Optional advertiser S2S postback template. */
    postbackUrl: text("postback_url"),
    isActive: boolean("is_active").notNull().default(true),
    isFastPay: boolean("is_fast_pay").notNull().default(false),
    /** Only reachable through a content locker. */
    isLockerOnly: boolean("is_locker_only").notNull().default(false),
    /** Stable public slug used in smartlinks and reporting. */
    slug: text("slug").notNull().default(""),
    payoutModel: text("payout_model").$type<OfferPayoutModel>().notNull().default("CPA"),
    /** What the advertiser pays the network per conversion. Margin = advertiserRevenue - payout. */
    advertiserRevenue: doublePrecision("advertiser_revenue").notNull().default(0),
    /** Targeted countries; empty means the single `country` column applies. */
    geos: jsonb("geos").$type<string[]>().notNull().default([]),
    os: text("os").notNull().default("All"),
    carrier: text("carrier").notNull().default("All"),
    allowedTraffic: text("allowed_traffic").notNull().default(""),
    prohibitedTraffic: text("prohibited_traffic").notNull().default(""),
    /** Multi-goal offers; the first goal is the default payout. */
    goals: jsonb("goals").$type<OfferGoal[]>().notNull().default([]),
    totalCap: integer("total_cap"),
    perPublisherCap: integer("per_publisher_cap"),
    budget: doublePrecision("budget").notNull().default(0),
    scheduleStart: ts("schedule_start"),
    scheduleEnd: ts("schedule_end"),
    /** Allowed hours in UTC, e.g. ["09:00-17:00"]. Empty means all day. */
    dayParting: jsonb("day_parting").$type<string[]>().notNull().default([]),
    visibility: text("visibility").$type<OfferVisibility>().notNull().default("PUBLIC"),
    /** Approval workflow: advertisers create DRAFT/PENDING offers; admins move them to APPROVED. */
    status: text("status").$type<OfferStatus>().notNull().default("APPROVED"),
    smartLink: boolean("smart_link").notNull().default(false),
    creatives: jsonb("creatives").$type<OfferCreative[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    managerId: text("manager_id"),
    updatedAt: updated(),
    createdAt: created(),
  },
  (t) => [
    index("cpa_offer_active_created").on(t.isActive, t.createdAt),
    index("cpa_offer_country").on(t.country),
    index("cpa_offer_device").on(t.device),
    index("cpa_offer_type").on(t.type),
    index("cpa_offer_advertiser").on(t.advertiserName),
  ],
);

/** One click from a publisher's traffic to an offer. */
export const cpaClick = pgTable(
  "cpa_click",
  {
    id: text("id").primaryKey(),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    country: text("country"),
    /** The publisher's own tracking token (their sub id). */
    subId: text("sub_id"),
    /** Link-builder dimensions; every one is a real DB column so reports can GROUP BY it. */
    sub1: text("sub1"),
    sub2: text("sub2"),
    sub3: text("sub3"),
    sub4: text("sub4"),
    sub5: text("sub5"),
    trafficSource: text("traffic_source"),
    creative: text("creative"),
    landingPage: text("landing_page"),
    /** The publisher_links row that produced this click, when the click came from the builder. */
    linkId: text("link_id"),
    createdAt: created(),
  },
  (t) => [
    index("cpa_click_user_created").on(t.userId, t.createdAt),
    index("cpa_click_offer_created").on(t.offerId, t.createdAt),
  ],
);

/** A conversion reported back for a click. One per click, enforced by the unique click id. */
export const cpaConversion = pgTable(
  "cpa_conversion",
  {
    id: text("id").primaryKey(),
    clickId: text("click_id")
      .notNull()
      .unique()
      .references(() => cpaClick.id, { onDelete: "cascade" }),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Major units (USD). Defaults to the offer payout when the postback omits it. */
    payout: doublePrecision("payout").notNull(),
    status: text("status").$type<CpaConversionStatus>().notNull().default("PENDING"),
    /** Raw advertiser callback parameters, kept for auditing. */
    postbackData: jsonb("postback_data").$type<Record<string, unknown>>(),
    createdAt: created(),
  },
  (t) => [
    index("cpa_conversion_user_created").on(t.userId, t.createdAt),
    index("cpa_conversion_offer_created").on(t.offerId, t.createdAt),
    index("cpa_conversion_status").on(t.status),
  ],
);

/** A publisher's request to withdraw their balance. */
export const cpaPayoutRequest = pgTable(
  "cpa_payout_request",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull(),
    method: text("method").$type<CpaPayoutMethod>().notNull().default("bKash"),
    /** Wallet number, email or account id the money should go to. */
    account: text("account").notNull().default(""),
    /** Name on the wallet / bank account. */
    accountName: text("account_name").notNull().default(""),
    /** Platform fee in USD and what the publisher actually receives. */
    fee: doublePrecision("fee").notNull().default(0),
    netAmount: doublePrecision("net_amount").notNull().default(0),
    status: text("status").$type<CpaPayoutStatus>().notNull().default("PENDING"),
    /** Admin's reason when a request is rejected, shown to the publisher. */
    reviewNote: text("review_note"),
    /** bKash/Nagad/bank transaction id the admin pasted after sending the money. */
    txnId: text("txn_id"),
    createdAt: created(),
  },
  (t) => [index("cpa_payout_request_user_created").on(t.userId, t.createdAt)],
);

/* ------------------------------------------------------------------ CPA fraud, audit and postback logs */

export const FRAUD_REASONS = ["bot", "duplicate", "vpn", "proxy"] as const;
export type FraudReason = (typeof FRAUD_REASONS)[number];

/** Every click the tracker refused to count. Kept apart from cpa_click so revenue is never polluted. */
export const fraudLogs = pgTable(
  "fraud_logs",
  {
    id: text("id").primaryKey(),
    /** The click id the tracker minted for the rejected request. */
    clickId: text("click_id").notNull(),
    /** Publisher the traffic belonged to; nullable for malformed tracking links. */
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id").references(() => cpaOffer.id, { onDelete: "cascade" }),
    reason: text("reason").$type<FraudReason>().notNull(),
    ip: text("ip"),
    createdAt: created(),
  },
  (t) => [
    index("fraud_logs_user_created").on(t.userId, t.createdAt),
    index("fraud_logs_offer_ip_created").on(t.offerId, t.ip, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ 15-layer CPA fraud review */

/**
 * Score bands. Never a single-signal block: the engine caps a one-signal case below REJECT, so a
 * publisher is only auto-rejected when at least two independent layers agree.
 * APPROVE < 30, HOLD 30-69, REJECT >= 70.
 */
export const FRAUD_BANDS = ["APPROVE", "HOLD", "REJECT"] as const;
export type FraudBand = (typeof FRAUD_BANDS)[number];

/** HOLD = waiting for a human, REJECTED = rejected with a reason the publisher can appeal. */
export const FRAUD_CASE_STATUSES = ["APPROVED", "HOLD", "REJECTED", "APPEALED", "OVERTURNED", "UPHELD"] as const;
export type FraudCaseStatus = (typeof FRAUD_CASE_STATUSES)[number];

export const FRAUD_APPEAL_STATUSES = ["PENDING", "ACCEPTED", "REJECTED"] as const;
export type FraudAppealStatus = (typeof FRAUD_APPEAL_STATUSES)[number];

export type FraudSignal = { key: string; label: string; points: number; detail: string };

/**
 * One automated review per scored conversion (or click). The raw layer hits are kept as JSON so the
 * decision stays explainable months later even after the rules change.
 */
export const fraudCases = pgTable(
  "fraud_cases",
  {
    id: text("id").primaryKey(),
    /** conversion | click */
    subjectType: text("subject_type").notNull().default("conversion"),
    /** Id of the conversion/click that was scored. Kept polymorphic, so not an FK. */
    subjectId: text("subject_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id").references(() => cpaOffer.id, { onDelete: "set null" }),
    clickId: text("click_id"),
    /** 0 (clean) to 100 (fraud). */
    score: integer("score").notNull().default(0),
    band: text("band").$type<FraudBand>().notNull().default("HOLD"),
    status: text("status").$type<FraudCaseStatus>().notNull().default("HOLD"),
    /** Every layer that fired, with the points and the human-readable evidence. */
    signals: jsonb("signals").$type<FraudSignal[]>().notNull().default([]),
    /** Copy of the strongest signal, used as the appeal-facing rejection reason. */
    primaryReason: text("primary_reason").notNull().default(""),
    decisionReason: text("decision_reason"),
    decidedBy: text("decided_by"),
    decidedAt: ts("decided_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    uniqueIndex("fraud_cases_subject_unique").on(t.subjectType, t.subjectId),
    index("fraud_cases_user_created").on(t.userId, t.createdAt),
    index("fraud_cases_band_status").on(t.band, t.status),
    index("fraud_cases_status_created").on(t.status, t.createdAt),
  ],
);

/** A publisher's challenge to a rejection. One open appeal per case; history is preserved. */
export const fraudAppeals = pgTable(
  "fraud_appeals",
  {
    id: text("id").primaryKey(),
    caseId: text("case_id")
      .notNull()
      .references(() => fraudCases.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    status: text("status").$type<FraudAppealStatus>().notNull().default("PENDING"),
    resolutionNote: text("resolution_note"),
    resolvedBy: text("resolved_by"),
    resolvedAt: ts("resolved_at"),
    createdAt: created(),
  },
  (t) => [
    index("fraud_appeals_case").on(t.caseId),
    index("fraud_appeals_user_created").on(t.userId, t.createdAt),
    index("fraud_appeals_status_created").on(t.status, t.createdAt),
  ],
);

export type FraudCase = typeof fraudCases.$inferSelect;
export type FraudAppeal = typeof fraudAppeals.$inferSelect;

export const AUDIT_ACTIONS = [
  "payout_request",
  "conversion",
  "login",
  "link_created",
  "link_copied",
  "locker_created",
  "offer_bookmarked",
  "api_key_created",
  "api_key_revoked",
  "postback_created",
  "postback_tested",
  "webhook_saved",
  "settings_updated",
  "kyc_submitted",
  "ticket_created",
  "callback_requested",
  "notification_read",
  "referral_created",
  "report_toggled",
  "smartlink_created",
  "landing_page_viewed",
  "unlock",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** A human-readable trail of the money and access events that matter. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    action: text("action").$type<AuditAction>().notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: created(),
  },
  (t) => [index("audit_logs_user_created").on(t.userId, t.createdAt), index("audit_logs_action").on(t.action)],
);

/** Every advertiser postback, including rejected and duplicate attempts. Never stores the shared secret. */
export const postbackLogs = pgTable(
  "postback_logs",
  {
    id: text("id").primaryKey(),
    clickId: text("click_id").notNull().default(""),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    offerId: text("offer_id").references(() => cpaOffer.id, { onDelete: "set null" }),
    rawData: jsonb("raw_data").$type<Record<string, unknown>>().notNull().default({}),
    /** accepted | duplicate | invalid_secret | invalid_params | unknown_click | cap_reached | error */
    status: text("status").notNull(),
    /** Destination used by a global postback test, and the response it returned. */
    url: text("url"),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    /** advertiser | test | webhook */
    source: text("source").notNull().default("advertiser"),
    createdAt: created(),
  },
  (t) => [
    index("postback_logs_click_created").on(t.clickId, t.createdAt),
    index("postback_logs_status_created").on(t.status, t.createdAt),
  ],
);

export type FraudLog = typeof fraudLogs.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type PostbackLog = typeof postbackLogs.$inferSelect;

/* ------------------------------------------------------------------ publisher platform (Sniper scope) */

/** Per-publisher preferences. Created lazily the first time the dashboard or settings is opened. */
export const publisherSettings = pgTable("publisher_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** IANA timezone used by every report date boundary. Default is GMT+6. */
  timezone: text("timezone").notNull().default("Asia/Dhaka"),
  kycStatus: text("kyc_status").$type<"NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED">().notNull().default("NOT_SUBMITTED"),
  kycDocument: text("kyc_document"),
  payoutMethod: text("payout_method"),
  payoutAccount: text("payout_account"),
  payoutAccountName: text("payout_account_name"),
  /** Preference only; enabling real 2FA still completes through the auth provider. */
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  dailyReport: boolean("daily_report").notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
});

/** A generated tracking link. `id` is the click id used in the public URL. */
export const publisherLinks = pgTable(
  "publisher_links",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    shortCode: text("short_code").unique(),
    trafficSource: text("traffic_source"),
    creative: text("creative"),
    landingPage: text("landing_page"),
    sub1: text("sub1"),
    sub2: text("sub2"),
    sub3: text("sub3"),
    sub4: text("sub4"),
    sub5: text("sub5"),
    clicks: integer("clicks").notNull().default(0),
    createdAt: created(),
  },
  (t) => [
    index("publisher_links_user_created").on(t.userId, t.createdAt),
    index("publisher_links_offer").on(t.offerId),
    index("publisher_links_short").on(t.shortCode),
  ],
);

/** Per-publisher bookmarked offers for the Bookmarked browse tab. */
export const offerBookmarks = pgTable(
  "offer_bookmarks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.offerId] })],
);

export const LOCKER_TYPES = ["content", "url", "file", "video", "offer_wall"] as const;
export type LockerType = (typeof LOCKER_TYPES)[number];

/** CPAGrip-style monetization units. One table, a typed config per locker type. */
export const publisherLockers = pgTable(
  "publisher_lockers",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<LockerType>().notNull(),
    name: text("name").notNull(),
    title: text("title").notNull().default(""),
    template: text("template").notNull().default("clean"),
    unlockCondition: text("unlock_condition").notNull().default("Complete 1 Offer"),
    lockedUrl: text("locked_url"),
    unlockDuration: text("unlock_duration").notNull().default("24h"),
    videoUrl: text("video_url"),
    overlayText: text("overlay_text").notNull().default(""),
    pointsPerDollar: doublePrecision("points_per_dollar").notNull().default(100),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("publisher_lockers_user_created").on(t.userId, t.createdAt)],
);

/** Publisher landing pages. Each one is an offer-backed trackable destination. */
export const landingPages = pgTable(
  "landing_pages",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id").references(() => cpaOffer.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    url: text("url").notNull(),
    createdAt: created(),
  },
  (t) => [index("landing_pages_user_created").on(t.userId, t.createdAt)],
);

/** One publisher-owned SmartLink. The route chooses the best DB offer for each visitor's GEO/device. */
export const smartLinks = pgTable(
  "smart_links",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    createdAt: created(),
  },
  (t) => [index("smart_links_user_created").on(t.userId, t.createdAt)],
);

/** Publisher-configured outbound postback URL, used by the Test Postback button and conversions. */
export const publisherPostbacks = pgTable(
  "publisher_postbacks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("Global Postback"),
    url: text("url").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: created(),
  },
  (t) => [index("publisher_postbacks_user").on(t.userId)],
);

/** Hashed feed keys. The plaintext is shown once, by the server action that creates it. */
export const publisherApiKeys = pgTable(
  "publisher_api_keys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull().unique(),
    lastUsedAt: ts("last_used_at"),
    revokedAt: ts("revoked_at"),
    createdAt: created(),
  },
  (t) => [index("publisher_api_keys_user").on(t.userId)],
);

/** Outbound conversion webhook configured by a publisher. */
export const publisherWebhooks = pgTable(
  "publisher_webhooks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    secret: text("secret").notNull(),
    events: text("events").array().notNull().default(sql`ARRAY['conversion']::text[]`),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: created(),
  },
  (t) => [index("publisher_webhooks_user").on(t.userId)],
);

export const publisherWebhookLogs = pgTable(
  "publisher_webhook_logs",
  {
    id: text("id").primaryKey(),
    webhookId: text("webhook_id")
      .notNull()
      .references(() => publisherWebhooks.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("pending"),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    createdAt: created(),
  },
  (t) => [index("publisher_webhook_logs_webhook").on(t.webhookId, t.createdAt)],
);

/** Real dashboard notifications. Marking one read is a DB update, not local state. */
export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("system"),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    read: boolean("read").notNull().default(false),
    createdAt: created(),
  },
  (t) => [index("notifications_user_created").on(t.userId, t.createdAt)],
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status").$type<"Open" | "Closed">().notNull().default("Open"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("support_tickets_user_created").on(t.userId, t.createdAt)],
);

/** FAQ copy is stored in the DB so the support page can be changed without a deploy. */
export const faqs = pgTable(
  "faqs",
  {
    id: text("id").primaryKey(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: created(),
  },
  (t) => [index("faqs_order").on(t.sortOrder)],
);

export const callbackRequests = pgTable(
  "callback_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
    note: text("note").notNull().default(""),
    status: text("status").$type<"PENDING" | "CALLED">().notNull().default("PENDING"),
    createdAt: created(),
  },
  (t) => [index("callback_requests_user_created").on(t.userId, t.createdAt)],
);

/** Publisher-to-publisher referral. The referred user id is unique so one signup can only be claimed once. */
export const publisherReferrals = pgTable(
  "publisher_referrals",
  {
    id: text("id").primaryKey(),
    referrerUserId: text("referrer_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    referredUserId: text("referred_user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    earnings: doublePrecision("earnings").notNull().default(0),
    createdAt: created(),
  },
  (t) => [index("publisher_referrals_referrer").on(t.referrerUserId, t.createdAt)],
);

export type PublisherSettings = typeof publisherSettings.$inferSelect;
export type PublisherLink = typeof publisherLinks.$inferSelect;
export type PublisherLocker = typeof publisherLockers.$inferSelect;
export type LandingPage = typeof landingPages.$inferSelect;
export type SmartLink = typeof smartLinks.$inferSelect;
export type PublisherPostback = typeof publisherPostbacks.$inferSelect;
export type PublisherApiKey = typeof publisherApiKeys.$inferSelect;
export type PublisherWebhook = typeof publisherWebhooks.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type Faq = typeof faqs.$inferSelect;

/* ------------------------------------------------------------------ advertiser panel */

export const ADVERTISER_CAMPAIGN_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "LIVE",
  "PAUSED",
  "REJECTED",
  "CLOSED",
] as const;
export type AdvertiserCampaignStatus = (typeof ADVERTISER_CAMPAIGN_STATUSES)[number];

export const ADVERTISER_PAYOUT_TYPES = ["CPL", "CPS", "CPI", "CPA"] as const;
export type AdvertiserPayoutType = (typeof ADVERTISER_PAYOUT_TYPES)[number];

export const ADVERTISER_LEDGER_KINDS = [
  "DEPOSIT",
  "ESCROW_RESERVE",
  "ESCROW_RELEASE",
  "CONVERSION_SPEND",
  "REVERSAL_REFUND",
  "PAYOUT",
  "ADJUSTMENT",
] as const;
export type AdvertiserLedgerKind = (typeof ADVERTISER_LEDGER_KINDS)[number];

export const ADVERTISER_INVOICE_STATUSES = ["PENDING", "PAID", "FAILED"] as const;
export type AdvertiserInvoiceStatus = (typeof ADVERTISER_INVOICE_STATUSES)[number];

export const ADVERTISER_PUBLISHER_STATUSES = ["PENDING", "APPROVED", "REJECTED", "PAUSED"] as const;
export type AdvertiserPublisherStatus = (typeof ADVERTISER_PUBLISHER_STATUSES)[number];

export const ADVERTISER_DEPOSIT_METHODS = ["bKash", "Nagad", "USDT", "Payoneer", "Wise", "Bank"] as const;
export type AdvertiserDepositMethod = (typeof ADVERTISER_DEPOSIT_METHODS)[number];

export const ADVERTISER_CREATIVE_SLOTS = ["300x250", "728x90", "logo"] as const;
export type AdvertiserCreativeSlot = (typeof ADVERTISER_CREATIVE_SLOTS)[number];

export type AdvertiserGeoPayout = { country: string; payout: number };

/** One money account per advertiser. Balances are kept here, never on the publisher wallet. */
export const advertiserAccount = pgTable(
  "advertiser_account",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    companyName: text("company_name").notNull().default(""),
    website: text("website").notNull().default(""),
    domain: text("domain").notNull().default(""),
    /** Contact details captured at advertiser signup. */
    country: text("country").notNull().default(""),
    phone: text("phone").notNull().default(""),
    /** Signup targets: Products, GEOs, Conversion and/or Budget. */
    whatToPromote: jsonb("what_to_promote").$type<string[]>().notNull().default([]),
    /** TXT record value the advertiser publishes at _leadx-verification.<domain>. */
    domainToken: text("domain_token").notNull(),
    domainVerifiedAt: ts("domain_verified_at"),
    domainCheckedAt: ts("domain_checked_at"),
    domainLastError: text("domain_last_error"),
    /** Available, unencumbered funds in USD. */
    balance: doublePrecision("balance").notNull().default(0),
    /** Funds reserved against submitted/live campaign budgets. */
    escrow: doublePrecision("escrow").notNull().default(0),
    lowBalanceNotifiedAt: ts("low_balance_notified_at"),
    /* ---- admin console fields ---- */
    skype: text("skype").notNull().default(""),
    telegram: text("telegram").notNull().default(""),
    /** PREPAID spends the wallet down; POSTPAID can run up to creditLimit before invoicing. */
    billingType: text("billing_type").$type<"PREPAID" | "POSTPAID">().notNull().default("PREPAID"),
    creditLimit: doublePrecision("credit_limit").notNull().default(0),
    /** Staff member who owns this account (admin_users.user_id). */
    managerId: text("manager_id"),
    status: text("status").$type<AdminAccountStatus>().notNull().default("ACTIVE"),
    privateNotes: text("private_notes").notNull().default(""),
    kycStatus: text("kyc_status").notNull().default("NOT_SUBMITTED"),
    kycCompanyDoc: text("kyc_company_doc").notNull().default(""),
    kycIdentityDoc: text("kyc_identity_doc").notNull().default(""),
    kycNote: text("kyc_note").notNull().default(""),
    suspendedReason: text("suspended_reason").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("advertiser_account_domain").on(t.domain)],
);

/** A campaign is the advertiser's unit of budget, targeting and reporting. */
export const advertiserCampaign = pgTable(
  "advertiser_campaign",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The network offer created for this campaign. Null only while a draft is being built. */
    offerId: text("offer_id").references(() => cpaOffer.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    vertical: text("vertical").notNull().default("General"),
    description: text("description").notNull().default(""),
    allowedTraffic: text("allowed_traffic").notNull().default(""),
    disallowedTraffic: text("disallowed_traffic").notNull().default(""),
    payoutType: text("payout_type").$type<AdvertiserPayoutType>().notNull().default("CPL"),
    basePayout: doublePrecision("base_payout").notNull().default(0),
    /** [{ country: "US", payout: 2.5 }] — traffic from a country not listed is rejected. */
    geoPayouts: jsonb("geo_payouts").$type<AdvertiserGeoPayout[]>().notNull().default([]),
    targetGeos: jsonb("target_geos").$type<string[]>().notNull().default([]),
    device: text("device").notNull().default("All"),
    os: text("os").notNull().default("All"),
    dailyCap: integer("daily_cap"),
    totalCap: integer("total_cap"),
    totalBudget: doublePrecision("total_budget").notNull().default(0),
    /** Approved conversion spend, net of reversals. */
    spent: doublePrecision("spent").notNull().default(0),
    /** Budget still held in escrow for this campaign. Released on close. */
    escrowHeld: doublePrecision("escrow_held").notNull().default(0),
    landingUrl: text("landing_url").notNull().default(""),
    backupLandingUrl: text("backup_landing_url").notNull().default(""),
    postbackUrl: text("postback_url").notNull().default(""),
    secretKey: text("secret_key").notNull(),
    status: text("status").$type<AdvertiserCampaignStatus>().notNull().default("PENDING_REVIEW"),
    reviewNote: text("review_note"),
    termsAcceptedAt: ts("terms_accepted_at"),
    submittedAt: ts("submitted_at"),
    liveAt: ts("live_at"),
    closedAt: ts("closed_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index("advertiser_campaign_advertiser_created").on(t.advertiserId, t.createdAt),
    index("advertiser_campaign_status").on(t.status),
    index("advertiser_campaign_offer").on(t.offerId),
  ],
);

/** Validated creative bytes. `draftKey` lets the wizard upload before the campaign row exists. */
export const advertiserCreative = pgTable(
  "advertiser_creative",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    campaignId: text("campaign_id").references(() => advertiserCampaign.id, { onDelete: "cascade" }),
    draftKey: text("draft_key").notNull(),
    slot: text("slot").$type<AdvertiserCreativeSlot>().notNull(),
    filename: text("filename").notNull(),
    mime: text("mime").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: bytea("bytes").notNull(),
    createdAt: created(),
  },
  (t) => [
    index("advertiser_creative_draft").on(t.draftKey),
    index("advertiser_creative_campaign").on(t.campaignId),
    uniqueIndex("advertiser_creative_draft_slot").on(t.draftKey, t.slot),
  ],
);

/** Immutable double-entry trail of every dollar that moves in the advertiser account. */
export const advertiserLedger = pgTable(
  "advertiser_ledger",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<AdvertiserLedgerKind>().notNull(),
    /** Positive major units. Direction is implied by kind. */
    amount: doublePrecision("amount").notNull(),
    balanceAfter: doublePrecision("balance_after").notNull(),
    escrowAfter: doublePrecision("escrow_after").notNull(),
    campaignId: text("campaign_id").references(() => advertiserCampaign.id, { onDelete: "set null" }),
    invoiceId: text("invoice_id"),
    /** Idempotency key: conv:<id>, rev:<id>, dep:<invoice>, reserve:<campaign>:<suffix>. */
    reference: text("reference"),
    note: text("note").notNull().default(""),
    createdAt: created(),
  },
  (t) => [
    index("advertiser_ledger_advertiser_created").on(t.advertiserId, t.createdAt),
    index("advertiser_ledger_campaign").on(t.campaignId),
    uniqueIndex("advertiser_ledger_reference").on(t.advertiserId, t.reference).where(sql`reference is not null`),
  ],
);

/** A manual top-up claim. Money is credited only after finance confirms the transaction. */
export const advertiserInvoice = pgTable(
  "advertiser_invoice",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    number: text("number").notNull().unique(),
    amount: doublePrecision("amount").notNull(),
    method: text("method").$type<AdvertiserDepositMethod>().notNull(),
    txnId: text("txn_id").notNull(),
    status: text("status").$type<AdvertiserInvoiceStatus>().notNull().default("PENDING"),
    note: text("note").notNull().default(""),
    reviewedBy: text("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    createdAt: created(),
  },
  (t) => [index("advertiser_invoice_advertiser_created").on(t.advertiserId, t.createdAt)],
);

/** Per-publisher terms for one advertiser. A private payout overrides the campaign base payout. */
export const advertiserPublisherAgreement = pgTable(
  "advertiser_publisher_agreement",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    publisherId: text("publisher_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<AdvertiserPublisherStatus>().notNull().default("PENDING"),
    privatePayout: doublePrecision("private_payout"),
    note: text("note").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    uniqueIndex("advertiser_publisher_agreement_pair").on(t.advertiserId, t.publisherId),
    index("advertiser_publisher_agreement_advertiser").on(t.advertiserId, t.updatedAt),
  ],
);

/** Every test postback the wizard fires, including failures. Never shown to another advertiser. */
export const advertiserPostbackTest = pgTable(
  "advertiser_postback_test",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    campaignId: text("campaign_id").references(() => advertiserCampaign.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    secret: text("secret").notNull(),
    ok: boolean("ok").notNull().default(false),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    error: text("error"),
    createdAt: created(),
  },
  (t) => [index("advertiser_postback_test_advertiser_created").on(t.advertiserId, t.createdAt)],
);

/** A conversion reversed from the advertiser's report, with the reason kept for audit. */
export const advertiserReversal = pgTable(
  "advertiser_reversal",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    campaignId: text("campaign_id").references(() => advertiserCampaign.id, { onDelete: "set null" }),
    conversionId: text("conversion_id")
      .notNull()
      .unique()
      .references(() => cpaConversion.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull(),
    reason: text("reason").notNull(),
    createdAt: created(),
  },
  (t) => [index("advertiser_reversal_advertiser_created").on(t.advertiserId, t.createdAt)],
);

/** The dashboard activity feed. Short, factual, money-aware. */
export const advertiserActivity = pgTable(
  "advertiser_activity",
  {
    id: text("id").primaryKey(),
    advertiserId: text("advertiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    detail: text("detail").notNull().default(""),
    amount: doublePrecision("amount"),
    campaignId: text("campaign_id").references(() => advertiserCampaign.id, { onDelete: "set null" }),
    createdAt: created(),
  },
  (t) => [index("advertiser_activity_advertiser_created").on(t.advertiserId, t.createdAt)],
);

export type AdvertiserAccount = typeof advertiserAccount.$inferSelect;
export type AdvertiserCampaign = typeof advertiserCampaign.$inferSelect;
export type AdvertiserCreative = typeof advertiserCreative.$inferSelect;
export type AdvertiserLedger = typeof advertiserLedger.$inferSelect;
export type AdvertiserInvoice = typeof advertiserInvoice.$inferSelect;
export type AdvertiserPublisherAgreement = typeof advertiserPublisherAgreement.$inferSelect;
export type AdvertiserPostbackTest = typeof advertiserPostbackTest.$inferSelect;
export type AdvertiserReversal = typeof advertiserReversal.$inferSelect;
export type AdvertiserActivity = typeof advertiserActivity.$inferSelect;

/* ------------------------------------------------------------------ admin console (Phase 1) */

/**
 * Staff membership in the admin console. A user listed in ADMIN_EMAILS is implicitly SUPER_ADMIN;
 * this table lets the owner grant narrower roles without touching the env allowlist.
 */
export const adminUsers = pgTable("admin_users", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  role: text("role").$type<AdminConsoleRole>().notNull().default("SUPPORT"),
  /** Extra permission keys on top of the role's matrix (never removes a grant). */
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  lastLoginAt: ts("last_login_at"),
  createdAt: created(),
  updatedAt: updated(),
});

/** Every privileged change made in the admin console. Append-only. */
export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").notNull().default(""),
    /** e.g. advertiser.approve, publisher.status, offer.update, export.csv */
    action: text("action").notNull(),
    targetType: text("target_type").notNull().default(""),
    targetId: text("target_id").notNull().default(""),
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip"),
    createdAt: created(),
  },
  (t) => [
    index("admin_audit_actor_created").on(t.actorId, t.createdAt),
    index("admin_audit_action_created").on(t.action, t.createdAt),
    index("admin_audit_target").on(t.targetType, t.targetId),
  ],
);

/** Admin-managed publisher profile. Preferences stay in publisher_settings; this is the staff view. */
export const publisherAccount = pgTable(
  "publisher_account",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    companyName: text("company_name").notNull().default(""),
    website: text("website").notNull().default(""),
    country: text("country").notNull().default(""),
    phone: text("phone").notNull().default(""),
    skype: text("skype").notNull().default(""),
    telegram: text("telegram").notNull().default(""),
    trafficSource: text("traffic_source").notNull().default(""),
    primaryGeo: text("primary_geo").notNull().default(""),
    vertical: text("vertical").notNull().default(""),
    experience: text("experience").notNull().default(""),
    group: text("group").$type<PublisherGroup>().notNull().default("NEW"),
    /** 0 (clean) to 100 (fraud). Drives the fraud review queue, never an automatic ban. */
    riskScore: integer("risk_score").notNull().default(0),
    status: text("status").$type<AdminAccountStatus>().notNull().default("ACTIVE"),
    managerId: text("manager_id"),
    privateNotes: text("private_notes").notNull().default(""),
    holdPayout: boolean("hold_payout").notNull().default(false),
    referralCode: text("referral_code").notNull().default(""),
    referredBy: text("referred_by"),
    kycStatus: text("kyc_status").notNull().default("NOT_SUBMITTED"),
    kycDocument: text("kyc_document").notNull().default(""),
    kycIdentityDoc: text("kyc_identity_doc").notNull().default(""),
    kycNote: text("kyc_note").notNull().default(""),
    suspendedReason: text("suspended_reason").notNull().default(""),
    approvalStatus: text("approval_status").$type<"PENDING" | "APPROVED" | "REJECTED">().notNull().default("PENDING"),
    approvalReason: text("approval_reason").notNull().default(""),
    approvedAt: ts("approved_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index("publisher_account_status").on(t.status),
    index("publisher_account_group").on(t.group),
    index("publisher_account_geo").on(t.primaryGeo),
  ],
);

/** A publisher asking for access to a REQUEST-visibility offer. */
export const offerAccessRequest = pgTable(
  "offer_access_request",
  {
    id: text("id").primaryKey(),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    publisherId: text("publisher_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<"PENDING" | "APPROVED" | "REJECTED">().notNull().default("PENDING"),
    note: text("note").notNull().default(""),
    reviewedBy: text("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("offer_access_request_pair").on(t.offerId, t.publisherId),
    index("offer_access_request_status").on(t.status),
  ],
);

/** Per-publisher override of an offer's payout and the network's revenue on it. */
export const publisherOfferPayout = pgTable(
  "publisher_offer_payout",
  {
    id: text("id").primaryKey(),
    publisherId: text("publisher_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    offerId: text("offer_id")
      .notNull()
      .references(() => cpaOffer.id, { onDelete: "cascade" }),
    payout: doublePrecision("payout").notNull(),
    revenue: doublePrecision("revenue").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("publisher_offer_payout_pair").on(t.publisherId, t.offerId)],
);

export type AdminUser = typeof adminUsers.$inferSelect;
export type AdminAuditLog = typeof adminAuditLog.$inferSelect;
export type PublisherAccount = typeof publisherAccount.$inferSelect;
export type OfferAccessRequest = typeof offerAccessRequest.$inferSelect;
export type PublisherOfferPayout = typeof publisherOfferPayout.$inferSelect;
