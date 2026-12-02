import "@fontsource-variable/inter/opsz.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";
import { Providers } from "@/components/providers";
import { PRODUCT } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: PRODUCT.name, template: `%s · ${PRODUCT.name}` },
  description: PRODUCT.tagline,
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F4F1" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0C0D" },
  ],
};

/**
 * Analytics is opt-in and env-driven — no fake IDs ship in the bundle.
 *
 * TODO: Add GA4 ID here  → set NEXT_PUBLIC_GA_ID (G-XXXXXXXXXX) in Vercel.
 * TODO: Add Meta Pixel ID → set NEXT_PUBLIC_META_PIXEL_ID (15–16 digits).
 *
 * When either is set, the matching hosts are already allowed by the CSP in
 * next.config.ts (script-src / connect-src / img-src).
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = (await cookies()).get("theme")?.value;
  // same classes as themeClass() in components/theme.tsx (a client file, so it can't be called here)
  const cls = t === "dark" || t === "light" ? t : "system";
  return (
    // the theme class comes from a cookie, so the first paint is right without an inline script
    <html lang="en" className={cls} suppressHydrationWarning>
      {/* browser extensions (ColorZilla, Grammarly) add attributes to body before React loads */}
      <body className="min-h-dvh font-sans text-[14px] leading-5" suppressHydrationWarning>
        {/* Inter and IBM Plex Mono are self-hosted by @fontsource — there is no third-party font
            host to preconnect to. The only optional cross-origin connection is analytics. */}
        {GA_ID ? <link rel="preconnect" href="https://www.googletagmanager.com" /> : null}
        {GA_ID ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true});`}
            </Script>
          </>
        ) : null}
        {META_PIXEL_ID ? (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
          </Script>
        ) : null}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
