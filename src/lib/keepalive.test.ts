import { afterAll, describe, expect, it } from "vitest";
import { GET as keepalive } from "@/app/api/cron/keepalive/route";

// VERCEL_ENV is absent locally (dev behaves as before: no secret = no gate).

describe("GET /api/cron/keepalive", () => {
  afterAll(() => {
    delete process.env.CRON_SECRET;
    delete process.env.VERCEL_ENV;
  });

  it("is open in development even without CRON_SECRET (Vercel Cron can't send a header it doesn't have)", async () => {
    delete process.env.CRON_SECRET;
    process.env.VERCEL_ENV = "development";
    const res = await keepalive(new Request("http://localhost/api/cron/keepalive"));
    // not 401 = past the auth gate; the rest (500/502 from an unconfigured or
    // unreachable Supabase in this environment) is irrelevant here
    expect(res.status).not.toBe(401);
  });

  it("401s in production when CRON_SECRET is unset, with or without a Bearer header", async () => {
    delete process.env.CRON_SECRET;
    process.env.VERCEL_ENV = "production";
    const res = await keepalive(new Request("http://localhost/api/cron/keepalive"));
    expect(res.status).toBe(401);
    const resAuth = await keepalive(new Request("http://localhost/api/cron/keepalive", { headers: { authorization: "Bearer anything" } }));
    expect(resAuth.status).toBe(401);
  });

  it("still 401s when CRON_SECRET is set and the header is wrong", async () => {
    process.env.CRON_SECRET = "s3cret";
    process.env.VERCEL_ENV = "production";
    const res = await keepalive(new Request("http://localhost/api/cron/keepalive", { headers: { authorization: "Bearer wrong" } }));
    expect(res.status).toBe(401);
  });
});
