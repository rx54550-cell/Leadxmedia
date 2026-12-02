import type { Metadata } from "next";
import { LegalList, LegalSection, LegalShell } from "@/components/marketing/legal-page";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Anti-Fraud Policy",
  description:
    "LeadXMedia has zero tolerance for bots, fake clicks and incentivized fraud. How we detect abuse, what happens to fraudulent accounts, and how to report it.",
  alternates: { canonical: `${SITE_URL}/anti-fraud` },
  openGraph: { title: "Anti-Fraud Policy · LeadXMedia", url: `${SITE_URL}/anti-fraud` },
};

export default function AntiFraudPage() {
  return (
    <LegalShell
      title="Anti-Fraud Policy"
      intro="Clean traffic protects publishers, advertisers and users. LeadXMedia does not tolerate fraud of any kind, and we enforce this policy without exception."
    >
      <LegalSection title="1. Zero tolerance">
        <p>
          Every advertiser pays for results, and every honest publisher deserves to be paid for real ones.
          Fraud takes money from both. Accounts that generate artificial or misleading traffic are removed,
          their unpaid earnings are forfeited, and confirmed cases may be reported to advertisers and to law
          enforcement.
        </p>
      </LegalSection>

      <LegalSection title="2. What counts as fraud">
        <LegalList
          items={[
            "Bots, scripts, automation, click farms, crawlers or any non-human traffic.",
            "Fake leads or fake conversions, including invented names, emails, phone numbers or payment details.",
            "Incentivized traffic that the advertiser has not explicitly approved for that offer.",
            "Cookie stuffing, pixel stuffing, hidden iframes, pop-unders or forced redirects.",
            "Misleading creatives, fake news pages, impersonation of a brand, or claims that hide the real cost.",
            "Self-referral, referring your own devices or accounts, or using a VPN to fake a country you are not in.",
            "Traffic to offers or countries that the campaign does not allow.",
            "Attempting to bypass caps, tracking, fraud checks or account limits, or operating multiple accounts.",
            "Malware, adware, spyware, unwanted installs, or any traffic that harms a user’s device.",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. How we detect abuse">
        <p>
          We review traffic continuously and on a scheduled basis. Our checks include click and conversion
          pattern analysis, IP and device fingerprinting, geo and carrier checks, time-on-page and engagement
          signals, duplicate-data matching with advertisers, and manual review of complaints. We may ask for
          traffic-source evidence or a short verification call before releasing a payout.
        </p>
      </LegalSection>

      <LegalSection title="4. Consequences">
        <LegalList
          items={[
            "Invalid conversions are reversed and removed from your balance.",
            "Payouts may be held while an account is under review.",
            "Confirmed fraud leads to permanent termination and forfeiture of unpaid earnings.",
            "Repeated or serious abuse may be reported to advertisers, payment providers and law enforcement.",
            "We may share evidence with other networks to prevent repeat abuse, as described in our Privacy Policy.",
          ]}
        />
      </LegalSection>

      <LegalSection title="5. Advertiser and publisher responsibilities">
        <p>
          Advertisers must give accurate offer terms, approve only genuine conversions and flag suspicious
          data promptly. Publishers must follow every offer’s rules, keep their traffic sources honest and
          cooperate with reasonable verification requests.
        </p>
      </LegalSection>

      <LegalSection title="6. Report fraud">
        <p>
          If you suspect fraud — as an advertiser, publisher or user — email{" "}
          <a
            href="mailto:report@leadxmedia.com"
            className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            report@leadxmedia.com
          </a>{" "}
          with as much detail as you can: the offer, the affiliate or sub-ID, timestamps, IP addresses and
          screenshots. Reports are treated confidentially. We aim to acknowledge every report within two
          business days.
        </p>
      </LegalSection>

      <LegalSection title="7. Appeals">
        <p>
          If your account was suspended and you believe it was a mistake, reply to the suspension email with
          your evidence. A reviewer who was not involved in the original decision will look at it again.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
