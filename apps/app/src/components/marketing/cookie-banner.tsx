"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const STORAGE_KEY = "lxm-cookie-consent";

/**
 * Cookie notice. Small, bottom-anchored card — never more than a third of the
 * screen on mobile. The choice is remembered in localStorage so it does not
 * reappear, and it is also mirrored to a first-party cookie for the server.
 */
export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      // ?consent=accepted|declined previews the chosen state (screenshots/QA) and
      // behaves exactly like pressing the matching button. ?consent=open forces the
      // banner for a screenshot without changing the stored choice.
      const preview = new URLSearchParams(window.location.search).get("consent");
      if (preview === "open") {
        setVisible(true);
        return;
      }
      if (preview === "accepted" || preview === "declined") {
        window.localStorage.setItem(STORAGE_KEY, preview);
        document.cookie = `${STORAGE_KEY}=${preview}; path=/; max-age=31536000; samesite=lax`;
        return;
      }
      if (!window.localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // private mode / storage blocked: still ask once per page view
      setVisible(true);
    }
  }, []);

  const choose = (value: "accepted" | "declined") => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
      document.cookie = `${STORAGE_KEY}=${value}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // ignore storage errors; the banner simply shows again next visit
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto w-auto max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_30px_70px_-30px_rgba(11,26,51,0.5)] sm:inset-x-auto sm:right-5 sm:bottom-5 sm:left-auto"
    >
      <p className="text-[12.5px] leading-5 text-[#475569]">
        We use cookies to improve your experience and measure traffic. Read our{" "}
        <Link href="/cookies" className="font-semibold text-[#1D4ED8] underline underline-offset-2">
          Cookie Policy
        </Link>
        .
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => choose("accepted")}
          aria-label="Accept cookies"
          className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-[#1D4ED8] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1E40AF] sm:flex-none"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => choose("declined")}
          aria-label="Decline cookies"
          className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-[12.5px] font-semibold text-[#0B1A33] transition-colors hover:bg-[#F8FAFC] sm:flex-none"
        >
          Decline
        </button>
      </div>
    </div>
  );
}
