import type { Metadata } from "next";
import { LegalList, LegalSection, LegalShell } from "@/components/marketing/legal-page";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The rules for using LeadXMedia: publisher eligibility, prohibited traffic, weekly payouts on Mondays with a $10 minimum, and account termination for fraud.",
  alternates: { canonical: `${SITE_URL}/terms` },
  openGraph: { title: "Terms of Service · LeadXMedia", url: `${SITE_URL}/terms` },
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      intro="These terms are the agreement between you and LeadXMedia. By creating an account or using the network you accept them. Please read them before you send any traffic."
    >
      <LegalSection title="1. Who we are">
        <p>
          LeadXMedia (“LeadXMedia”, “we”, “us”) operates a performance marketing (CPA) network. We connect
          publishers who have traffic with advertisers who have offers. We are not the advertiser and we do
          not control the products or services advertised. The advertiser is responsible for the offer, its
          landing page and its own compliance obligations.
        </p>
      </LegalSection>

      <LegalSection title="2. Eligibility and accounts">
        <LegalList
          items={[
            "You must be at least 18 years old, or the age of majority where you live, to open an account.",
            "You must provide accurate registration details and keep them up to date. One person or company may not operate duplicate accounts to claim bonuses or avoid limits.",
            "You are responsible for everything that happens under your account, including keeping your password and API keys private. We never ask for your password by email, chat or phone.",
            "Accounts may be reviewed before or after activation. We may ask for identity or traffic-source verification and may pause payouts until it is complete.",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Publisher obligations">
        <p>As a publisher you agree to promote offers honestly and only with traffic you are allowed to send.</p>
        <LegalList
          items={[
            "Use only the tracking links, creatives and landing pages we provide, or creative you have permission to use.",
            "Follow each offer’s restrictions, including allowed countries, devices, traffic types and any prohibited keywords or brands.",
            "Do not misrepresent the offer, hide material terms, or make income claims you cannot support.",
            "Comply with the laws that apply to you, including advertising, consumer-protection and data-protection law, and with the rules of any platform you advertise on.",
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Prohibited traffic and fraud">
        <p>
          LeadXMedia has zero tolerance for fraud. The following is strictly prohibited and may result in
          immediate suspension, reversal of conversions and permanent termination:
        </p>
        <LegalList
          items={[
            "Bots, automated clicks, click farms, crawlers, iframes, pop-unders or any artificial traffic.",
            "Incentivized traffic that is not explicitly approved for the specific offer, including “click for reward” schemes.",
            "Fake or misleading clicks, forced redirects, malware, adware, spyware or unwanted software installs.",
            "Cookie stuffing, cookie dropping, pixel stuffing, domain spoofing or any attempt to take credit for conversions you did not generate.",
            "Self-referral, incentivizing users to enter false data, or submitting another person’s information without consent.",
            "Creating multiple accounts, sharing accounts, or attempting to bypass tracking, caps or fraud controls.",
            "Any activity that breaks the law, infringes intellectual property, or harms users or advertisers.",
          ]}
        />
        <p>
          We investigate suspicious activity and may withhold payment for traffic under review. Confirmed
          fraud forfeits unpaid earnings and may be reported to advertisers and, where appropriate, to law
          enforcement. See our Anti-Fraud Policy for how to report abuse.
        </p>
      </LegalSection>

      <LegalSection title="5. Payments">
        <LegalList
          items={[
            "Payouts are processed weekly, every Monday, for approved conversions from the previous period.",
            "The minimum payout is $10. Balances below the minimum roll over to the next payout cycle.",
            "We pay in US dollars via Payoneer, Wise, Binance and PayPal. You are responsible for any fees charged by your provider and for providing correct payment details.",
            "Conversions may be reversed if the advertiser rejects them for fraud, duplicate data, chargebacks, cancellations, returns or breach of the offer terms. Reversals are deducted from your balance and may create a negative balance.",
            "Payouts may be delayed while an account is under review, while verification is incomplete, or where required by law.",
            "You are responsible for the taxes that apply to your earnings in your own country.",
          ]}
        />
      </LegalSection>

      <LegalSection title="6. Advertisers">
        <p>
          Advertisers agree to provide accurate offer terms, honour approved conversions, keep landing pages
          compliant and pay LeadXMedia on time. Advertisers may not use the network to collect data they are
          not permitted to collect, or to promote illegal, deceptive or harmful products.
        </p>
      </LegalSection>

      <LegalSection title="7. Intellectual property">
        <p>
          The LeadXMedia name, logo, platform and documentation belong to us. We grant you a limited,
          non-exclusive, revocable licence to use our tracking links and creatives for the purpose of
          promoting offers during the term of your account. You may not copy, resell or reverse engineer the
          platform, or use our brand in a way that suggests endorsement you do not have.
        </p>
      </LegalSection>

      <LegalSection title="8. Suspension and termination">
        <p>
          You may close your account at any time. We may suspend or terminate your account, with or without
          notice, if we reasonably believe you have broken these terms, created risk for advertisers or users,
          or attempted fraud. On termination, approved and unpaid earnings may still be paid after a review
          period; earnings tied to confirmed fraud are forfeited.
        </p>
      </LegalSection>

      <LegalSection title="9. Disclaimers">
        <p>
          The network is provided “as is”. We do not guarantee a particular volume of offers, conversion
          rates, earnings or uptime. Offers can change or be paused by advertisers without notice. Any
          earnings examples shown on this website are illustrative, are not a promise of income, and results
          vary based on traffic, offer availability and other factors outside our control.
        </p>
      </LegalSection>

      <LegalSection title="10. Limitation of liability">
        <p>
          To the maximum extent permitted by law, LeadXMedia is not liable for indirect, incidental, special
          or consequential damages, or for lost profits, revenue or data. Our total liability for any claim
          relating to the network is limited to the amount we paid you in the three months before the claim
          arose.
        </p>
      </LegalSection>

      <LegalSection title="11. Indemnity">
        <p>
          You agree to indemnify LeadXMedia against claims, losses and costs (including reasonable legal fees)
          that arise from your traffic, your content, your breach of these terms, or your violation of any law
          or third-party right.
        </p>
      </LegalSection>

      <LegalSection title="12. Changes to these terms">
        <p>
          We may update these terms. Material changes will be posted on this page with a new “Last Updated”
          date, and where appropriate we will notify you by email. Continuing to use the network after a
          change means you accept the updated terms.
        </p>
      </LegalSection>

      <LegalSection title="13. Governing law and disputes">
        <p>
          These terms are governed by the laws of the jurisdiction in which LeadXMedia is registered, without
          regard to conflict-of-law rules. Before starting formal proceedings, please contact us so we can try
          to resolve the issue informally.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
