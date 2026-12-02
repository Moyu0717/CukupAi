// End-to-end check against a running server (npm run dev) and the real Supabase project.
// Run in a second terminal:  npm run smoke
// Optional env: BASE_URL (default http://localhost:3000), SMOKE_EMAIL, SMOKE_PASSWORD
// Needs "Confirm email" turned off in Supabase Auth so sign-up returns a session.
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const BASE = process.env.BASE_URL || "http://localhost:3000";
const email = process.env.SMOKE_EMAIL || `smoke${Date.now()}@cukupai.dev`;
const password = process.env.SMOKE_PASSWORD || `Smoke-${Math.random().toString(36).slice(2)}-9x`;
let failures = 0;

function check(label: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `  -> ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, ""), anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local");
  const supabase = createClient(url, anon, { auth: { persistSession: false } });

  let { data, error } = await supabase.auth.signUp({ email, password });
  if (!data.session && data.user) {
    throw new Error(`Sign-up worked but returned no session: turn OFF "Confirm email" in Supabase (Authentication > Sign In / Providers > Email), then delete unconfirmed user ${email}.`);
  }
  if (!data.session) ({ data, error } = await supabase.auth.signInWithPassword({ email, password }));
  if (!data.session) throw new Error(`Could not get a session: ${error?.message}`);
  console.log(`Signed in as test user ${email}`);
  const token = data.session.access_token;

  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  };

  check("401 without token", (await fetch(`${BASE}/api/state`)).status === 401);

  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const plus = (n: number) => new Date(Date.parse(today) + n * 86_400_000).toISOString().slice(0, 10);

  let r = await call("POST", "/api/onboarding", { display_name: "Smoke", balance: 450, daily_essential: 25, next_income_date: plus(10) });
  check("onboarding", r.status === 200 && r.body?.lifeline?.safe_to_spend === 200, r.body);

  r = await call("POST", "/api/receivables", { who: "Ali", amount: 80, expected_date: plus(4) });
  check("create receivable", r.status === 201, r.body);
  const receivableId = r.body?.receivable?.id;

  r = await call("POST", "/api/chat", { message: `${plus(5)} 去 KL 比赛，预算 RM150，还没付` });
  const action = r.body?.actions?.[0];
  check("Milo proposes create_event", r.status === 200 && action?.tool_name === "create_event", r.body);
  check("preview 200 -> 50", r.body?.preview?.safe_to_spend_before === 200 && r.body?.preview?.safe_to_spend_after === 50, r.body?.preview);

  if (action) {
    r = await call("POST", `/api/actions/${action.id}/confirm`);
    check("confirm writes the event", r.status === 200 && r.body?.lifeline?.safe_to_spend === 50, r.body?.lifeline);
    r = await call("POST", `/api/actions/${action.id}/confirm`);
    check("second confirm is refused (409)", r.status === 409, r.body);
  }

  r = await call("GET", "/api/lifeline?extra=100&onTime=0");
  check("what-if: shoes, late repayment -> -50", r.body?.simulated?.end_balance === -50 && !!r.body?.simulated?.shortfall_date, r.body?.simulated);
  r = await call("GET", "/api/lifeline?extra=100&onTime=1");
  check("what-if: shoes, on-time repayment -> 30", r.body?.simulated?.end_balance === 30, r.body?.simulated);

  r = await call("POST", "/api/transactions", { type: "expense", amount: 8, category: "food", note: "lunch" });
  check("record expense", r.status === 201, r.body);
  const txId = r.body?.transaction?.id;
  r = await call("POST", "/api/transactions", { type: "expense", amount: 8, category: "food" });
  check("duplicate warning (409)", r.status === 409 && r.body?.code === "possible_duplicate", r.body);
  r = await call("DELETE", `/api/transactions/${txId}`);
  check("delete restores balance", r.status === 200 && (await call("GET", "/api/state")).body?.profile?.balance === 450);

  r = await call("POST", `/api/receivables/${receivableId}/settle`, {});
  check("settle receivable", r.status === 200 && r.body?.receivable?.status === "settled", r.body);
  r = await call("GET", "/api/state");
  check("balance after repayment = 530", r.body?.profile?.balance === 530, r.body?.profile);

  // ---- v2: settings, calendar, birthdays, today, rewind, notifications, holidays (no AI calls) ----
  r = await call("PATCH", "/api/profile", { state_code: "MLK", break_daily: 15 });
  check("v2 profile: state MLK", r.status === 200 && r.body?.profile?.state_code === "MLK", r.body);
  const safeBefore = r.body?.lifeline?.safe_to_spend;

  r = await call("POST", "/api/people", { name: "Mum", relation: "parent", birthday: plus(3).slice(5), budget: 50 });
  check("v2 birthday saved", r.status === 201 && r.body?.person?.next === plus(3), r.body);
  r = await call("GET", "/api/state");
  check("v2 birthday reserved (-50)", r.body?.lifeline?.safe_to_spend === Math.max(0, safeBefore - 50) && r.body?.birthdays?.length === 1, r.body?.lifeline);

  r = await call("POST", "/api/calendar", { kind: "break", label: "Sem break", start_date: plus(30), end_date: plus(60) });
  check("v2 calendar period", r.status === 201 && r.body?.periods?.length === 1, r.body);

  r = await call("GET", "/api/today");
  check("v2 today", r.status === 200 && typeof r.body?.allowance === "number" && r.body.left <= r.body.allowance && !!r.body?.notification?.title, r.body);

  r = await call("POST", "/api/transactions", { type: "expense", amount: 12, category: "food", note: "bubble tea" });
  check("v2 record bubble tea", r.status === 201, r.body);
  r = await call("GET", "/api/rewind?keyword=bubble&days=7");
  check("v2 rewind adds RM12 back", r.status === 200 && r.body?.amount === 12 && r.body?.rewound?.end_balance === Math.round((r.body?.actual?.end_balance + 12) * 100) / 100, r.body);

  r = await call("POST", "/api/ingest/notification", { sample: 0 });
  check("v2 notification -> proposed", r.status === 200 && r.body?.status === "proposed" && r.body?.action?.args?.amount === 8.5, r.body);
  if (r.body?.action?.id) {
    const c = await call("POST", `/api/actions/${r.body.action.id}/confirm`);
    const tx = (await call("GET", "/api/transactions?limit=1")).body?.transactions?.[0];
    check("v2 confirm notification", c.status === 200 && tx?.source === "notification", tx);
  }
  r = await call("POST", "/api/ingest/notification", { sample: 4 });
  check("v2 OTP ignored", r.body?.status === "ignored", r.body);

  // ---- migration 003 (ILMUcode review): manual holiday, semester income ----
  r = await call("POST", "/api/calendar", { kind: "holiday", label: "Cuti Peristiwa", start_date: plus(2), end_date: plus(2) });
  check("003 manual holiday", r.status === 201, r.body);
  r = await call("PATCH", "/api/profile", { income_cadence: "semester" });
  check("003 income cadence", r.status === 200 && r.body?.profile?.income_cadence === "semester", r.body);
  check("003 manual holiday counted", (r.body?.holidays ?? []).some((h: { name: string }) => h.name === "Cuti Peristiwa"), r.body?.holidays);
  r = await call("POST", "/api/ingest/notification", { package: "com.cimb.cimbocto", title: "CIMB", text: `Acct xxxx1234 DR RM45.00 ${Date.now()} TNG` });
  check("review: DR bank SMS -> expense 45", r.body?.status === "proposed" && r.body?.action?.args?.amount === 45 && r.body?.action?.args?.type === "expense", r.body);

  r = await call("GET", "/api/holidays");
  check("v2 holidays feed", r.status === 200 && Array.isArray(r.body?.holidays) && r.body?.source === "officeholidays.com", { source: r.body?.source, n: r.body?.holidays?.length });

  r = await call("DELETE", "/api/me");
  check("delete my data", r.status === 200, r.body);

  console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
  console.log(`Test user ${email} can be deleted in Supabase → Authentication → Users.`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
