import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: { host: "localhost:3000", ...(cookie ? { cookie } : {}) },
  });

describe("homepage redirect", () => {
  it("sends a signed-in visitor to /dashboard, never the retired /app route", async () => {
    const res = await proxy(request("/", "better-auth.session_token=abc"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/dashboard");
  });

  it("keeps the landing page public for anonymous visitors", async () => {
    const res = await proxy(request("/"));
    expect(res.headers.get("location")).toBeNull();
  });
});
