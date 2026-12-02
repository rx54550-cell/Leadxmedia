import { ImageResponse } from "next/og";

export const alt = "LeadXMedia — Turn Your Traffic Into Real Revenue";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BARS = [18, 26, 22, 34, 31, 44, 41, 56, 68, 84];

/**
 * Open Graph / Twitter share card, generated at build time with next/og so the
 * repo ships no binary asset and the image always matches the brand.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FFFFFF",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 44,
              height: 44,
              borderRadius: 11,
              background: "#1D4ED8",
              color: "#FFFFFF",
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            L
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#0B1A33" }}>
            Lead<span style={{ color: "#1D4ED8" }}>XMedia</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 620 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                fontSize: 68,
                lineHeight: 1.05,
                fontWeight: 700,
                letterSpacing: "-2.5px",
                color: "#0B1A33",
              }}
            >
              Turn Your Traffic Into <span style={{ color: "#1D4ED8" }}>&nbsp;Real Revenue</span>
            </div>
            <div style={{ display: "flex", marginTop: 26, fontSize: 26, color: "#475569" }}>
              Global CPA offers · Weekly payouts every Monday
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 400,
              border: "1px solid #E2E8F0",
              borderRadius: 22,
              padding: "30px 32px 26px",
              background: "#FFFFFF",
              boxShadow: "0 24px 60px -40px rgba(11,26,51,0.45)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", fontSize: 17, color: "#64748B" }}>Today&apos;s Earnings</div>
              <div
                style={{
                  display: "flex",
                  background: "#F0FDF4",
                  color: "#16A34A",
                  borderRadius: 999,
                  padding: "4px 10px",
                  fontSize: 15,
                  fontWeight: 600,
                }}
              >
                +18.2%
              </div>
            </div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 54, fontWeight: 700, color: "#0B1A33" }}>
              $1,240.50
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 9, height: 120, marginTop: 22 }}>
              {BARS.map((height, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    flex: 1,
                    height: `${height}%`,
                    borderRadius: 6,
                    background: index === BARS.length - 1 ? "#1D4ED8" : "#DBEAFE",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 20, color: "#94A3B8" }}>
          leadxmedia.vercel.app · New publisher-first CPA network
        </div>
      </div>
    ),
    size,
  );
}
