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

Set up the database: in the Supabase SQL editor, run `supabase/schema.sql`, then `supabase/functions.sql`, `supabase/demo.sql`, then `supabase/migrations/002_lifeline_v2.sql`, `003_review_fixes.sql`, `004_review_hardening.sql`, `005_income_range.sql`, `006_reset_demo_income_range.sql` and `007_update_transaction.sql` (all safe to run twice).

On Windows, if `npm run build` fails with `EXDEV` on a Next.js telemetry file, run `$env:NEXT_TELEMETRY_DISABLED=1; npm run build` in PowerShell.

### Frontend sign-in

Use `@supabase/supabase-js` in the browser with the anon key: `supabase.auth.signInWithPassword({ email, password })` (or `signUp` — email confirmation is off, so sign-up signs in directly); then send `session.access_token` as `Authorization: Bearer <token>` on every API call.

## API

All endpoints need `Authorization: Bearer <Supabase access token>`. Amounts are in RM.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/onboarding` | Balance, daily essentials, next income date (`D/M/YYYY` ok), optional `income_min`/`income_max` (RM) |
| GET | `/api/state` | Everything the home page needs |
| GET | `/api/lifeline?extra=100&onTime=1&override_<eventId>=120` | What-if (read only) |
| GET/POST | `/api/transactions` · PATCH/DELETE `/api/transactions/:id` | Spending and income (PATCH fixes a wrong amount/category/date atomically) |
| GET/POST | `/api/events` · PATCH/DELETE `/api/events/:id` | Future plans |
| GET/POST | `/api/receivables` · POST `/api/receivables/:id/settle` · DELETE `/api/receivables/:id` | Money owed to you (delete drops the reminder; received money stays) |
| POST | `/api/chat` | Talk to Milo → proposed actions or a simulation; optional `persona` (`gentle` / `sassy` / `coach`) |
| POST | `/api/actions/:id/confirm` · `/reject` | Confirm or reject Milo's proposal |
| POST | `/api/transcribe` | Audio (`audio` form field) → text |
| GET | `/api/cron/keepalive` | Daily Vercel Cron ping so the free Supabase project is never paused |
| GET | `/api/today` | Today's allowance, spent, left, status + ready-made notification text (widget / ongoing notification / lock screen) |
| GET | `/api/habits` | Usual daily spend by type of day (class weekday / weekend / sem break / public holiday) and by category |
| PATCH | `/api/profile` | Settings: `state_code`, `country`, `break_daily`, `auto_record_notifications`, onboarding numbers, `income_min`/`income_max`, `balance` (corrects the cash figure itself) |
| GET | `/api/holidays?from=&to=` | Public holidays for the user's country / Malaysian state |
| GET/POST | `/api/calendar` · DELETE `/api/calendar/:id` | Academic calendar (term / break / exam) |
| POST | `/api/calendar/parse` | Pasted calendar text or an image → periods to confirm (saves nothing) |
| GET/POST/PATCH | `/api/people` · PATCH/DELETE `/api/people/:id` | Birthdays and custom yearly items (relation `custom`), reserved in the Lifeline |
| GET | `/api/rewind?transaction_id=` · `?keyword=&days=` · `?category=&days=` | Time rewind: what if I had not bought it (read only) |
| POST | `/api/ingest/notification` | Android bank / e-wallet notification → proposed transaction (`{sample: 0-4}` for the demo) |
| GET | `/api/actions` | Proposed actions waiting for confirmation |
| DELETE | `/api/me` | Delete all of my financial data |
| POST | `/api/auth/forgot-password` | Send a password-recovery email (no auth; always `{ ok: true }`) |
| POST | `/api/auth/reset-password` | Set a new password (Bearer = the recovery session's token) |
| POST | `/api/demo/reset` | Reload demo numbers (only when `ALLOW_DEMO_RESET=1`) |

Password reset: the Supabase Auth redirect allowlist must include `https://cukup-ai.vercel.app/reset-password`.

## Frontend integration

- `client/cukup-api.ts`: a typed, framework-free client for every endpoint. Copy it into the frontend.
- `mocks/*.json`: sample responses generated from the real engine (`npx tsx scripts/mocks.ts`), so the UI can be built before signing in.
- CORS: `localhost:3000` and `localhost:5173` are allowed; add other frontend origins in `ALLOWED_ORIGINS`.

## Known limitations

- Single currency (RM), single cash balance. No bank integration: transactions are entered by voice, chat or by hand.
- The planning window ends at the next income date. If none is set, a 14-day estimate is used and labelled.
- The habit model is plain statistics over the last 60 days (no AI), blended with the user's own estimate until there is a week of data.
- Reading notifications only works on Android. iOS does not allow it.
- Holidays come from officeholidays.com iCal feeds (cached for a day). If the feed is down, those days count as normal days.
- Edits by voice: Milo can delete a wrong transaction ("delete my last one"), cancel a plan by name, add yearly items and delete pending-money reminders — all through the same confirm card. Manual edits are on the Records and Planner pages.

## Roadmap

Receipt scanning, root-cause analysis of shortfalls, proactive reminders, more countries' school calendars.
