import { kvStore } from "@leadxmedia/db";
import { sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { SITE_URL } from "@/lib/site";
import { db } from "@/server/db";
import { sendMail } from "@/server/email";

/**
 * Starter-kit email capture from the homepage popup.
 *
 * The lead is stored in kv before the email is attempted, so a temporary mail
 * outage never loses a signup. The response reports whether the mail transport
 * actually delivered, and the popup only claims "sent" when that is true.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const MAX_PER_HOUR = 5;

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function clientIp(request: Request) {
  // Vercel sets x-forwarded-for; the first hop is the visitor.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

function kitEmail() {
  const html = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1A33">
    <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#1D4ED8;font-weight:600">LeadXMedia Starter Kit</p>
    <h1 style="font-size:26px;line-height:1.2;margin:8px 0 12px">5 offers that pay $10+ and a 1-page TikTok script</h1>
    <p style="font-size:14px;line-height:1.7;color:#475569">
      Here is the short version. Everything below is an example to help you start — live payouts and
      availability are always shown inside your account.
    </p>

    <h2 style="font-size:17px;margin:24px 0 8px">5 offer picks to start with</h2>
    <ol style="font-size:14px;line-height:1.8;color:#475569;padding-left:20px">
      <li><strong style="color:#0B1A33">Finance App Signup (USA)</strong> — $12.00 per approved lead</li>
      <li><strong style="color:#0B1A33">Insurance Quote (UK)</strong> — $18.00 per approved lead</li>
      <li><strong style="color:#0B1A33">Travel Rewards Card (Canada)</strong> — $14.00 per approved lead</li>
      <li><strong style="color:#0B1A33">Mobile Game Install (Australia)</strong> — $10.50 per install</li>
      <li><strong style="color:#0B1A33">Survey Panel Signup (Germany)</strong> — $11.00 per completed signup</li>
    </ol>

    <h2 style="font-size:17px;margin:24px 0 8px">1-page TikTok script</h2>
    <p style="font-size:14px;line-height:1.8;color:#475569">
      <strong style="color:#0B1A33">Hook (0–3s):</strong> “I made my first $84 online with one link — here is exactly what I did.”<br />
      <strong style="color:#0B1A33">Body (3–20s):</strong> Show the offer in your dashboard, say who it is for and one real benefit.
      Keep it honest: no promises of easy money, no fake screenshots.<br />
      <strong style="color:#0B1A33">CTA (20–25s):</strong> “Link is in my bio if you want to try it.”
    </p>

    <h2 style="font-size:17px;margin:24px 0 8px">Your next 3 steps</h2>
    <ol style="font-size:14px;line-height:1.8;color:#475569;padding-left:20px">
      <li>Join free — it takes about 30 seconds.</li>
      <li>Pick one offer that matches your audience.</li>
      <li>Copy your tracking link and post your first video.</li>
    </ol>

    <p style="margin:26px 0">
      <a href="${SITE_URL}/signup" style="display:inline-block;background:#1D4ED8;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:12px">Join free in 30 seconds</a>
    </p>

    <p style="font-size:12px;line-height:1.7;color:#94A3B8">
      Payouts run every Monday with a $10 minimum. Results vary by traffic and effort — this is not a
      promise of income. Questions? Reply to this email or write to
      <a href="mailto:support@leadxmedia.com" style="color:#1D4ED8">support@leadxmedia.com</a>.
    </p>
  </div>`;

  const text = [
    "LeadXMedia Starter Kit",
    "",
    "5 offer picks to start with (examples; live rates are in your account):",
    "1. Finance App Signup (USA) - $12.00 per approved lead",
    "2. Insurance Quote (UK) - $18.00 per approved lead",
    "3. Travel Rewards Card (Canada) - $14.00 per approved lead",
    "4. Mobile Game Install (Australia) - $10.50 per install",
    "5. Survey Panel Signup (Germany) - $11.00 per completed signup",
    "",
    "1-page TikTok script",
    "Hook (0-3s): I made my first $84 online with one link - here is exactly what I did.",
    "Body (3-20s): Show the offer, say who it is for and one real benefit. No promises of easy money, no fake screenshots.",
    "CTA (20-25s): Link is in my bio if you want to try it.",
    "",
    "Next steps: join free, pick one offer, post your first video.",
    `${SITE_URL}/signup`,
    "",
    "Payouts every Monday, $10 minimum. Results vary by traffic and effort - not a promise of income.",
    "Questions? support@leadxmedia.com",
  ].join("\n");

  return { html, text };
}

export async function POST(request: Request) {
  let body: { email?: unknown; company?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; company?: unknown };
  } catch {
    return json({ ok: false, error: "Send a valid email address." }, 400);
  }

  // Hidden honeypot: only a bot fills it. Pretend success and store nothing.
  if (typeof body.company === "string" && body.company.trim() !== "") {
    return json({ ok: true, delivered: false });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Please enter a valid email address." }, 400);
  }

  const ipHash = hash(clientIp(request));

  try {
    // Per-IP hourly cap so the form cannot be used to mail-bomb an address.
    const hour = Math.floor(Date.now() / 3_600_000);
    const [rate] = await db()
      .insert(kvStore)
      .values({ key: `starter-kit:rate:${ipHash}:${hour}`, value: { count: 1 } })
      .onConflictDoUpdate({
        target: kvStore.key,
        set: {
          value: sql`jsonb_set(${kvStore.value}, '{count}', ((coalesce((${kvStore.value}->>'count')::int, 0) + 1))::text::jsonb)`,
        },
      })
      .returning({ value: kvStore.value });

    const count = Number((rate?.value as { count?: number } | undefined)?.count ?? 1);
    if (count > MAX_PER_HOUR) {
      return json({ ok: false, error: "Too many requests from this connection. Try again later." }, 429);
    }

    // Store first: a mail outage must not lose the lead. Keyed by email hash, so
    // asking twice updates one row instead of creating duplicates.
    const value = {
      email,
      requestedAt: new Date().toISOString(),
      source: "starter-kit-popup",
      ipHash,
    };
    await db()
      .insert(kvStore)
      .values({ key: `starter-kit:${hash(email)}`, value })
      .onConflictDoUpdate({ target: kvStore.key, set: { value } });

    const { html, text } = kitEmail();
    let delivered = false;
    try {
      ({ delivered } = await sendMail({
        to: email,
        subject: "Your LeadXMedia Starter Kit — 5 offers + TikTok script",
        html,
        text,
        replyTo: "support@leadxmedia.com",
        fromName: "LeadXMedia",
      }));
    } catch {
      // Stored above; the popup shows an honest "saved, delivery pending" state.
      delivered = false;
    }

    return json({ ok: true, delivered });
  } catch {
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
