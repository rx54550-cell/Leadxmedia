import type { Metadata } from "next";
import { LegalList, LegalSection, LegalShell } from "@/components/marketing/legal-page";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What LeadXMedia collects (email, IP address, click and conversion data), why we collect it, who we share it with, and how to exercise your privacy rights.",
  alternates: { canonical: `${SITE_URL}/privacy` },
  openGraph: { title: "Privacy Policy · LeadXMedia", url: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      intro="This policy explains what data LeadXMedia collects, why we need it, and the choices you have. We keep it in plain English."
    >
      <LegalSection title="1. Data we collect">
        <LegalList
          items={[
            <>
              <strong className="font-semibold text-[#0B1A33]">Account data</strong> — your name, email
              address, password hash, country, role and account settings. We never store your password in
              plain text.
            </>,
            <>
              <strong className="font-semibold text-[#0B1A33]">Technical data</strong> — IP address, browser
              and device type, operating system, language, referring page and timestamps. This is generated
              automatically when you visit the site.
            </>,
            <>
              <strong className="font-semibold text-[#0B1A33]">Tracking data</strong> — the click identifiers,
              sub-IDs, campaign parameters and conversion events needed to attribute a sale or lead to the
              right publisher and to detect fraud.
            </>,
            <>
              <strong className="font-semibold text-[#0B1A33]">Payout data</strong> — the payment method and
              account details you provide so we can pay you, plus the transaction records needed for
              accounting and tax.
            </>,
            <>
              <strong className="font-semibold text-[#0B1A33]">Support data</strong> — messages you send us and
              the records of those conversations.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="2. How we use your data">
        <LegalList
          items={[
            "To create and secure your account, verify your identity and prevent duplicate or fraudulent accounts.",
            "To track clicks and conversions, calculate earnings and process weekly payouts.",
            "To detect and block bots, fake clicks and other invalid traffic.",
            "To provide support and respond to your questions.",
            "To send service messages (for example payout confirmations or policy updates). Marketing email is optional and you can opt out at any time.",
            "To meet legal, tax and accounting obligations, and to enforce our Terms of Service.",
            "To understand how the site is used so we can improve it, using aggregated statistics where possible.",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Legal bases (EEA and UK)">
        <p>
          Where the GDPR or UK GDPR applies, we rely on: performance of a contract (running your account and
          paying you), legitimate interests (fraud prevention, network security and service improvement),
          consent (optional cookies and marketing email), and legal obligation (tax and accounting records).
        </p>
      </LegalSection>

      <LegalSection title="4. Cookies and similar technologies">
        <p>
          We use a small number of cookies and local storage entries to keep you signed in, remember your
          theme and cookie choice, and measure traffic. Details and controls are in our{" "}
          <a href="/cookies" className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]">
            Cookie Policy
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="5. Sharing — we do not sell your data">
        <p>We do not sell personal data. We share only what is necessary with:</p>
        <LegalList
          items={[
            "Advertisers and their tracking platforms, so a conversion can be validated and paid.",
            "Service providers that host the platform, send email, process payments or provide analytics, under contracts that limit their use of the data.",
            "Professional advisers, auditors and authorities where required by law, or where needed to investigate fraud or protect our rights.",
            "A buyer or successor in the event of a merger or acquisition, subject to this policy.",
          ]}
        />
      </LegalSection>

      <LegalSection title="6. Retention">
        <p>
          Account data is kept while your account is open and for a reasonable period afterwards so we can
          meet legal obligations and resolve disputes. Click and conversion records are kept only as long as
          needed for attribution, fraud review and accounting. When data is no longer needed we delete or
          anonymise it.
        </p>
      </LegalSection>

      <LegalSection title="7. Security">
        <p>
          We use HTTPS, hashed passwords, access controls, encryption in transit and fraud monitoring. No
          system is perfectly secure, but we work to protect your data and to notify you and the relevant
          authority if a breach affecting your personal data occurs.
        </p>
      </LegalSection>

      <LegalSection title="8. International transfers">
        <p>
          We may process data in countries other than yours. Where data leaves the EEA or UK, we use
          appropriate safeguards such as standard contractual clauses.
        </p>
      </LegalSection>

      <LegalSection title="9. Your rights">
        <p>
          Depending on where you live, you may have the right to access, correct, delete or port your data,
          to object to or restrict certain processing, and to withdraw consent. California residents may also
          request disclosure of categories of data collected and opt out of “sharing” as defined by the CCPA.
        </p>
        <p>
          To exercise a right, email{" "}
          <a
            href="mailto:support@leadxmedia.com"
            className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            support@leadxmedia.com
          </a>
          . We may need to verify your identity before we act, and we will respond within the time required by
          law. You can also complain to your local data-protection authority.
        </p>
      </LegalSection>

      <LegalSection title="10. Children">
        <p>
          The network is for adults. We do not knowingly collect data from anyone under 18. If you believe a
          minor has created an account, contact us and we will remove it.
        </p>
      </LegalSection>

      <LegalSection title="11. Changes to this policy">
        <p>
          We may update this policy. The new version is posted here with a new “Last Updated” date, and
          material changes will be announced by email or in the dashboard.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
