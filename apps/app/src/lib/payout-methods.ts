/**
 * Payout methods shown to publishers. Bangladesh-first: mobile wallets most people already use,
 * then the international routes for publishers who need them. Fees and minimums live here so the
 * form preview and the server action always agree.
 */

export type PayoutGroup = "local" | "international";
export type PayoutField = "phone" | "email" | "account";

export type PayoutMethod = {
  /** Value stored on the payout row (and shown in history). */
  id: string;
  name: string;
  /** Two letters for the little coloured badge. */
  short: string;
  group: PayoutGroup;
  /** Percent, e.g. 2 = 2%. */
  feePct: number;
  min: number;
  field: PayoutField;
  fieldLabel: string;
  /** Small print under the method card. */
  note: string;
};

export const PAYOUT_METHODS: PayoutMethod[] = [
  {
    id: "bKash",
    name: "bKash",
    short: "bK",
    group: "local",
    feePct: 2,
    min: 10,
    field: "phone",
    fieldLabel: "Your bKash number",
    note: "2% fee · min $10",
  },
  {
    id: "Nagad",
    name: "Nagad",
    short: "Na",
    group: "local",
    feePct: 2,
    min: 10,
    field: "phone",
    fieldLabel: "Your Nagad number",
    note: "2% fee · min $10",
  },
  {
    id: "Rocket",
    name: "Rocket",
    short: "Ro",
    group: "local",
    feePct: 2,
    min: 10,
    field: "phone",
    fieldLabel: "Your Rocket number",
    note: "2% fee · min $10",
  },
  {
    id: "Upay",
    name: "Upay",
    short: "Up",
    group: "local",
    feePct: 2,
    min: 10,
    field: "phone",
    fieldLabel: "Your Upay number",
    note: "2% fee · min $10",
  },
  {
    id: "Tap",
    name: "Tap",
    short: "Ta",
    group: "local",
    feePct: 2,
    min: 10,
    field: "phone",
    fieldLabel: "Your Tap number",
    note: "2% fee · min $10",
  },
  {
    id: "Payoneer",
    name: "Payoneer",
    short: "Pn",
    group: "international",
    feePct: 3,
    min: 20,
    field: "email",
    fieldLabel: "Your Payoneer email",
    note: "3% fee · min $20",
  },
  {
    id: "Binance",
    name: "Binance / USDT",
    short: "BN",
    group: "international",
    feePct: 1,
    min: 10,
    field: "account",
    fieldLabel: "Your Binance email or USDT wallet address",
    note: "1% fee · min $10",
  },
  {
    id: "Wise",
    name: "Wise",
    short: "Wi",
    group: "international",
    feePct: 3,
    min: 20,
    field: "email",
    fieldLabel: "Your Wise email",
    note: "3% fee · min $20",
  },
  {
    id: "Perfect Money",
    name: "Perfect Money",
    short: "PM",
    group: "international",
    feePct: 2,
    min: 10,
    field: "account",
    fieldLabel: "Your Perfect Money account number",
    note: "2% fee · min $10",
  },
  {
    id: "Payeer",
    name: "Payeer",
    short: "Py",
    group: "international",
    feePct: 2,
    min: 10,
    field: "account",
    fieldLabel: "Your Payeer account number",
    note: "2% fee · min $10",
  },
];

export function payoutMethod(id: string): PayoutMethod | undefined {
  return PAYOUT_METHODS.find((method) => method.id === id);
}

export const localMethods = PAYOUT_METHODS.filter((m) => m.group === "local");
export const internationalMethods = PAYOUT_METHODS.filter((m) => m.group === "international");

/** Round to cents so fee + net always add up to the amount. */
export const roundMoney = (value: number) => Math.round(value * 100) / 100;

export function feeFor(method: PayoutMethod, amount: number) {
  const fee = roundMoney((amount * method.feePct) / 100);
  return { fee, net: roundMoney(amount - fee) };
}

/**
 * What the publisher sees in their own history. The admin always sees the full details (they need
 * them to send the money), but the publisher only needs to recognise the account.
 */
export function maskAccount(methodId: string, value: string): string {
  const account = value.trim();
  if (!account) return "";

  const method = payoutMethod(methodId);
  if (method?.field === "phone" && account.length >= 8)
    return `${account.slice(0, 3)}****${account.slice(-3)}`;

  if (account.includes("@")) {
    const [name, domain] = account.split("@");
    if (name && domain) return `${name.slice(0, 2)}***@${domain}`;
  }

  if (account.length > 8) return `${account.slice(0, 4)}…${account.slice(-4)}`;
  return `${account.slice(0, 2)}${"*".repeat(Math.max(account.length - 4, 2))}${account.slice(-2)}`;
}

const PHONE = /^01[3-9]\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns a human error for the account field, or null when it looks right. */
export function validateAccount(method: PayoutMethod, value: string): string | null {
  const account = value.trim();
  if (!account) return "This field is required.";
  if (method.field === "phone")
    return PHONE.test(account) ? null : "Number should be 11 digits starting with 01.";
  if (method.field === "email") return EMAIL.test(account) ? null : "Enter a valid email address.";
  if (account.length < 6) return "Enter a valid account number or wallet address.";
  return null;
}
