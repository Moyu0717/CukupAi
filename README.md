# CukupAI

**Your financial lifeline for everyday life.** Don't just track your money. Understand how long it can support your life.

CukupAI helps university students in Malaysia see how many days their money will last, what they can safely spend today, and what happens *before* they make a purchase. They talk to **Milo**, a voice and chat assistant, in Chinese, English, Malay or a mix.

## What it does

- **Financial Lifeline**: a day-by-day cash-flow projection until the next allowance or PTPTN. It shows safe-to-spend, the first risk day and the first day the money runs out.
- **Milo**: say "下星期去 KL 比赛，大概 RM150" and Milo turns it into a planned event. Every change is shown on a confirm card, with its effect on safe-to-spend, before anything is saved.
- **What-if**: "如果我现在买 RM100 的鞋呢？" runs a simulation, comparing a friend paying back on time with paying late, without touching real records.
- **Pending money**: money friends owe you is tracked but never counted as cash until it arrives.

## Responsible AI

- **The LLM never does the maths.** It only turns sentences into structured tool calls. Every amount, date and balance is computed by deterministic, tested code (`src/lib/lifeline.ts`).
- **Confirm before write.** Nothing reaches the database until the user confirms it on screen.
- **Ask, don't guess.** If a date, amount or payment status is missing, Milo asks.
- **Pending ≠ cash.** Expected money is used only in clearly labelled scenarios.
- **Privacy.** Row-level security isolates each user's data, and users can wipe their own data (`DELETE /api/me`). No bank passwords, no payments, no transfers.

## AI models

| Use | Model | Fallback |
| --- | --- | --- |
| Understanding and tool calling | ILMU `ilmu-glm-5.3-flash` | Gemini (Google AI Studio) |
| Explaining simulations | ILMU `ilmu-glm-5.3-flash` | Gemini |
| Speech to text | ILMU `ilmu-asr-v4.2` | Groq Whisper, then browser Web Speech |

## Tech stack

Next.js 15 (App Router, API routes) · TypeScript · Supabase (Postgres + Auth + RLS) · Vercel · Vitest

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in your keys, never commit this file
npm test                     # Lifeline engine and validation tests
npm run spike                # check the LLM picks the right tools
npm run dev
```

Set up the database: in the Supabase SQL editor, run `supabase/schema.sql`, then `supabase/functions.sql` (and `supabase/demo.sql` for the demo reset).

On Windows, if `npm run build` fails with `EXDEV` on a Next.js telemetry file, run `$env:NEXT_TELEMETRY_DISABLED=1; npm run build` in PowerShell.

### Frontend sign-in

Use `@supabase/supabase-js` in the browser with the anon key: `supabase.auth.signInWithOtp({ email })` sends a magic link; then send `session.access_token` as `Authorization: Bearer <token>` on every API call.

## API

All endpoints need `Authorization: Bearer <Supabase access token>`. Amounts are in RM.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/onboarding` | Balance, daily essentials, next income date |
| GET | `/api/state` | Everything the home page needs |
| GET | `/api/lifeline?extra=100&onTime=1&override_<eventId>=120` | What-if (read only) |
| GET/POST | `/api/transactions` · DELETE `/api/transactions/:id` | Spending and income |
| GET/POST | `/api/events` · PATCH `/api/events/:id` | Future plans |
| GET/POST | `/api/receivables` · POST `/api/receivables/:id/settle` | Money owed to you |
| POST | `/api/chat` | Talk to Milo → proposed actions or a simulation |
| POST | `/api/actions/:id/confirm` · `/reject` | Confirm or reject Milo's proposal |
| POST | `/api/transcribe` | Audio (`audio` form field) → text |
| GET | `/api/cron/keepalive` | Daily Vercel Cron ping so the free Supabase project is never paused |
| DELETE | `/api/me` | Delete all of my financial data |
| POST | `/api/demo/reset` | Reload demo numbers (only when `ALLOW_DEMO_RESET=1`) |

## Frontend integration

- `client/cukup-api.ts`: a typed, framework-free client for every endpoint. Copy it into the frontend.
- `mocks/*.json`: sample responses (state, what-if, chat) generated from the real engine, so the UI can be built before signing in.
- CORS: `localhost:3000` and `localhost:5173` are allowed; add other frontend origins in `ALLOWED_ORIGINS`.

## Known limitations

- Single currency (RM), single cash balance. No bank integration: transactions are entered by voice, chat or by hand.
- The planning window ends at the next income date. If none is set, a 14-day estimate is used and labelled.
- Daily essentials are one average number per day.
- Edits and cancellations are done on the Records and Planner pages, not by voice yet.

## Roadmap

Receipt scanning, payment-notification capture (Android), lifestyle learning from history, root-cause analysis of shortfalls, proactive reminders.
