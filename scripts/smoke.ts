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

  console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
  console.log(`Test user ${email} can be deleted in Supabase → Authentication → Users.`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
