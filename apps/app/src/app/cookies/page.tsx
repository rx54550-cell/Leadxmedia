import type { Metadata } from "next";
import { LegalList, LegalSection, LegalShell } from "@/components/marketing/legal-page";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "How LeadXMedia uses cookies and local storage: sign-in sessions, theme preference, cookie consent, and consent-based traffic analytics.",
  alternates: { canonical: `${SITE_URL}/cookies` },
  openGraph: { title: "Cookie Policy · LeadXMedia", url: `${SITE_URL}/cookies` },
};

const COOKIE_ROWS = [
  {
    name: "Session",
    purpose: "Keeps you signed in to your dashboard.",
    type: "Strictly necessary",
    life: "Until sign-out",
  },
  {
    name: "Cookie consent",
    purpose: "Remembers whether you accepted or declined cookies.",
    type: "Necessary",
    life: "1 year",
  },
  {
    name: "Theme",
    purpose: "Remembers light or dark mode in the app.",
    type: "Preference",
    life: "1 year",
  },
  {
    name: "Analytics",
    purpose: "Counts visits and measures which pages are useful.",
    type: "Analytics (consent)",
    life: "Up to 12 months",
  },
  {
    name: "Attribution",
    purpose: "Attributes a click or conversion to the correct publisher.",
    type: "Tracking",
    life: "Up to 30 days",
  },
] as const;

export default function CookiesPage() {
  return (
    <LegalShell
      title="Cookie Policy"
      intro="Cookies are small files a website stores on your device. LeadXMedia uses as few as possible, and you are in control of the optional ones."
    >
      <LegalSection title="1. Why we use cookies">
        <p>
          Cookies and similar technologies (such as local storage) keep you signed in, remember your
          preferences, protect the network from fraud and — only with your consent — help us understand how
          the site is used.
        </p>
      </LegalSection>

      <LegalSection title="2. The cookies we set">
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[10.5px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">
                <th className="px-4 py-3">Cookie</th>
                <th className="px-4 py-3">Purpose</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Lifetime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {COOKIE_ROWS.map((row) => (
                <tr key={row.name}>
                  <td className="px-4 py-3 font-semibold text-[#0B1A33]">{row.name}</td>
                  <td className="px-4 py-3 text-[#475569]">{row.purpose}</td>
                  <td className="px-4 py-3 text-[#475569]">{row.type}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#475569]">{row.life}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[12.5px] text-[#94A3B8]">
          Specific cookie names may change as the platform evolves; the categories and purposes above stay
          the same.
        </p>
      </LegalSection>

      <LegalSection title="3. Strictly necessary cookies">
        <p>
          These are needed to run the service — signing in, keeping your session secure and remembering your
          cookie choice. They cannot be switched off through the banner because the site cannot work without
          them.
        </p>
      </LegalSection>

      <LegalSection title="4. Analytics and tracking">
        <LegalList
          items={[
            "Analytics cookies are optional and are only used after you press “Accept” in the cookie banner.",
            "Attribution cookies are set when you click a publisher’s tracking link. They tell the advertiser which publisher generated a conversion so the correct person is paid. They do not contain your password or payment details.",
            "We do not use cookies to sell your personal data or to build advertising profiles for third parties.",
          ]}
        />
      </LegalSection>

      <LegalSection title="5. Third parties">
        <p>
          Advertisers and their tracking partners may set their own cookies on their landing pages, under
          their own policies. Payment providers such as Payoneer, Wise, Binance and PayPal set cookies on
          their own sites when you use them. We do not control those cookies.
        </p>
      </LegalSection>

      <LegalSection title="6. Managing cookies">
        <p>
          You can accept or decline optional cookies in the banner, and change your mind at any time by
          clearing the site’s storage in your browser settings. Every major browser also lets you block or
          delete cookies entirely; some parts of the site, such as signing in, may stop working if you do.
        </p>
      </LegalSection>

      <LegalSection title="7. Changes and contact">
        <p>
          If we add a new category of cookie we will update this page and, where required, ask for consent
          again. Questions? Email{" "}
          <a
            href="mailto:support@leadxmedia.com"
            className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            support@leadxmedia.com
          </a>
          .
        </p>
      </LegalSection>
    </LegalShell>
  );
}
