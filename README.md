# CukupAI

**Know what you can spend today, before the allowance runs out.**

CukupAI is an AI money buddy for university students in Malaysia. It tracks spending for you (bank alerts, voice or chat), works out how many days your money will last, and tells you what you can safely spend today. Built for ILMUcode: Jom Bina 2026.

## Try it

| | |
| --- | --- |
| **Android app** (full features) | [Download the latest APK](https://github.com/Moyu0717/CukupAi/releases/latest) |
| **Web app** | https://cukup-ai.vercel.app |

Sign up with any email and password (no email confirmation), then fill in the 30-second setup.

### Install the Android app

1. On an Android phone, open the [latest release](https://github.com/Moyu0717/CukupAi/releases/latest) and download `CukupAI.apk`.
2. Open the file. If asked, allow your browser to "Install unknown apps".
3. Open CukupAI, sign up and finish setup.
4. Bank alerts: **Settings → Notifications → Read bank notifications**, then allow CukupAI under Android's *Notification access*. Pick your bank and e-wallet apps under **Apps to read**.
5. Widget: long-press your home screen → Widgets → CukupAI.

No real payment needed to try it: **Settings → Notifications → Simulate a bank notification (demo)**.

## What it does

- **Today's budget + Lifeline**: a day-by-day projection until the next allowance or PTPTN, with today's safe-to-spend amount and the first day the money would run out.
- **Automatic bank alerts (Android)**: reads notifications only from the bank and e-wallet apps you pick (TNG eWallet, GX Bank, Maybank, …) and turns them into records: one tap to confirm, or fully automatic. Transfers between your own accounts don't count as spending.
- **Mochi, your AI buddy**: say or type "I spent RM2 just now" in English, BM, Chinese or a mix. Mochi asks for anything missing and shows a confirm card before saving. Three personalities: gentle bestie, cheeky friend, strict coach.
- **What-if**: try a purchase before you make it and see whether you would run out before the allowance.
- **Planner**: semester dates, public holidays (by state), birthdays and planned events are all counted in the Lifeline. The academic calendar can be read from a photo.
- **Always in sight**: a lock-screen notification bar and a home-screen widget show what is left today.
- **Pending money**: money friends owe you is tracked but never counted as cash until it arrives.
- English, Bahasa Melayu and 中文 throughout.

## Real user

Our real user is a university friend who often overspent without noticing and found it hard to keep logging expenses and working out what was left. They agreed to take part and to appear in this submission, installed the APK and used CukupAI on their own phone. Their Records screen (5–7 Dec) shows TNG eWallet payments recorded automatically from bank alerts ("auto"), plus entries they logged themselves.

On their phone: the Records screen, the home-screen widget, the lock-screen budget bar, and Settings with bank notifications being read.

<img src="docs/real-user/records.jpeg" alt="Real user's Records screen" width="190"> <img src="docs/real-user/widget.png" alt="Home-screen widget" width="190"> <img src="docs/real-user/lock-screen.png" alt="Lock-screen budget notification" width="190"> <img src="docs/real-user/settings.png" alt="Settings with bank-notification reading on" width="190">

Our chat with the user (shared with their permission): the invitation, installing the APK, and their feedback. They liked the lock-screen budget and automatic recording, and asked for a warning before going over the daily budget, which is on our roadmap.

<img src="docs/real-user/chat-1.png" alt="Chat with real user, part 1" width="160"> <img src="docs/real-user/chat-2.png" alt="Chat with real user, part 2" width="160"> <img src="docs/real-user/chat-3.png" alt="Chat with real user, part 3" width="160"> <img src="docs/real-user/chat-4.png" alt="Chat with real user, part 4" width="160"> <img src="docs/real-user/chat-5.png" alt="Chat with real user, part 5" width="160"> <img src="docs/real-user/chat-6.png" alt="Chat with real user, part 6" width="160">

## Repository layout

| Folder | What is in it |
| --- | --- |
| `src/` | Next.js web app and the API (`src/app/api`), plus the Lifeline engine and tests (`src/lib`) |
| `mobile/` | Android app (Expo / React Native): screens, widget, and the native notification listener (`mobile/modules/installed-apps`) |
| `supabase/` | Database schema, functions and migrations |
| `client/` | Typed API client shared with the frontend |
| `public/` | Web icons and images |
| `docs/` | Plans, development log and real-user proof (`docs/real-user`) |
| `design-reference/` | UI reference images |
| `mocks/`, `scripts/` | Sample API responses and developer scripts |

## Responsible AI

- **The LLM never does the maths.** It only turns sentences into structured tool calls. Every amount, date and balance is computed by deterministic, tested code (`src/lib/lifeline.ts`).
- **Confirm before write.** Nothing reaches the database until the user confirms it on screen.
- **Ask, don't guess.** If a date, amount or payment status is missing, Mochi asks.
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
| POST | `/api/chat` | Talk to Mochi (the buddy) → proposed actions or a simulation; optional `persona` (`gentle` / `sassy` / `coach`) |
| POST | `/api/actions/:id/confirm` · `/reject` | Confirm or reject the buddy's proposal |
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

- Single currency (RM), single cash balance. No direct bank connection: transactions come from Android bank/e-wallet notifications, voice, chat or manual entry.
- The planning window ends at the next income date. If none is set, a 14-day estimate is used and labelled.
- The habit model is plain statistics over the last 60 days (no AI), blended with the user's own estimate until there is a week of data.
- Reading notifications only works on Android. iOS does not allow it.
- Holidays come from officeholidays.com iCal feeds (cached for a day). If the feed is down, those days count as normal days.
- Edits by voice: Mochi can delete a wrong transaction ("delete my last one"), cancel a plan by name, add yearly items and delete pending-money reminders — all through the same confirm card. Manual edits are on the Records and Planner pages.

## Roadmap

A warning before going over today's budget (asked for by our real user), receipt scanning, root-cause analysis of shortfalls, proactive reminders, more countries' school calendars.
