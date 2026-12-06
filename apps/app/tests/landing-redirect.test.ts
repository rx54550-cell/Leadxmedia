import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: { host: "localhost:3000", ...(cookie ? { cookie } : {}) },
  });

describe("homepage never redirects", () => {
  it("renders the landing page for a signed-in visitor instead of redirecting to /app", async () => {
    const res = await proxy(request("/", "better-auth.session_token=abc"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("keeps the landing page public for anonymous visitors", async () => {
    const res = await proxy(request("/"));
    expect(res.headers.get("location")).toBeNull();
  });
});
