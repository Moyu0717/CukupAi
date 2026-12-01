// Day-1 check: can the model pick the right tool with the right numbers?
// Run: npm run spike            (uses LLM_PROVIDER, then the fallback)
//      npm run spike -- gemini  (force one provider)
import { readFileSync, existsSync } from "node:fs";
import { chat, type Provider } from "../src/lib/llm";
import { TOOLS } from "../src/lib/tools";

// Load .env.local without extra dependencies
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const provider = process.argv[2] as Provider | undefined;
const today = "2026-12-01";
const cases: [string, string][] = [
  ["我刚刚吃饭花了 RM8", "record_transaction expense 8"],
  ["下星期 7 号去 KL 比赛，大概 RM150，还没付", "create_event 2026-12-07 150"],
  ["我帮 Ali 付了 RM30，他星期五还", "record_transaction 30 + create_receivable Ali 30 2026-12-04"],
  ["Ali 刚刚还我 RM30 了", "settle_receivable Ali 30"],
  ["如果我现在买 RM100 的鞋呢？", "simulate extra_spend 100"],
];

const system = `You are Milo, a money assistant for Malaysian university students. Today is ${today} (Tuesday).
Reply in the user's language. Never do arithmetic yourself; use tools. If date, amount or payment status is missing, ask instead of guessing.
Pending money: Ali owes RM30.`;

async function main() {
  let ok = 0;
  for (const [text, expected] of cases) {
    const t0 = Date.now();
    try {
      const r = await chat({ provider, tools: TOOLS, messages: [{ role: "system", content: system }, { role: "user", content: text }] });
      const calls = r.tool_calls.map((c) => `${c.name} ${JSON.stringify(c.args)}`).join(" | ") || `(no tool) ${r.content}`;
      console.log(`\n[${r.provider}, ${Date.now() - t0}ms] ${text}\n  expected: ${expected}\n  got:      ${calls}`);
      if (r.tool_calls.length) ok++;
    } catch (err) {
      console.log(`\n${text}\n  ERROR: ${err}`);
    }
  }
  console.log(`\n${ok}/${cases.length} returned a tool call. Check the numbers and dates by eye.`);
}

main();
