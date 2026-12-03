# CukupAI 开发日志

时间为马来西亚时间（MYT）。

## 2026-12-01
- 19:25 backend P0 部署到 https://cukup-ai.vercel.app，生产环境 smoke 14/14 通过。
- 22:30 完成生命线功能差距分析（9 项：已有 1，部分 3，缺 5）。
- 23:21 celine 决定 9 项全部做。前端框架未定（Flutter / Expo / Kotlin，看队友技能）。
- 23:25 写好 v2 框架文档 `docs/PLAN_v2.md`，等确认后开工。代码未改动。
- 23:30 前端定为 Expo。更新 PLAN_v2.md（加第 7 节 Expo 配合），新增 FRONTEND_PLAN.md（前端框架、页面、时间表）。代码未改动。
- 23:28 celine 说开工。
- 23:35 [步骤1] 新增 `supabase/migrations/002_lifeline_v2.sql`（profiles 加 country/state_code/break_daily_sen/auto_record_notifications；新表 calendar_periods、people、notification_events；transactions.source 加 notification）。
- 23:35 [步骤1] 新增 `src/lib/habits.ts`：日子类型（假期 > 公共假期 > 上课平日/周末；吉打、吉兰丹、登嘉楼周末为周五六）、习惯模型（60 天、按日子类型日均、和估计值以 7 天权重混合）、生日转事件、今日额度公式。引擎 `project()` 支持按日期的每日花费。单元测试 5 个通过。
- 23:40 [步骤2] 新增 `src/lib/holidays.ts`：按州读取 officeholidays.com 的 iCal（每州一条，自动只含该州假期），缓存 1 天，失败时当普通日处理。测试 2 个通过。注意：container 连不到该网站，要在 Vercel 上验证。
- 23:45 [步骤1-3] 新 API：/api/today、/api/habits、/api/holidays、PATCH /api/profile、/api/calendar(+[id])、/api/people(+[id])、/api/rewind。/api/state 多了 today_budget、habits、birthdays、holidays。DELETE /api/me 也会删新表。tsc 通过，全部 28 个测试通过。
- 23:50 [步骤4] 新增 `src/lib/notify.ts`（规则解析：金额、方向、商家、类别，忽略 OTP/TAC/促销；5 条 demo 样例）和 `src/lib/ingest.ts`：去重（hash 唯一）、已知银行/钱包 app 规则看不懂时才问 flash、默认生成待确认、设置开了才自动入账。API：POST /api/ingest/notification（`{sample: 0-4}` = 模拟通知）、GET /api/actions（待确认列表）。确认后交易 source = notification。测试 2 个通过。
- 23:55 [步骤3] Milo 新工具 `rewind`（"如果上周没买奶茶会怎样"），用同一个引擎，flash 只负责解释数字。
- 23:55 新增 POST /api/calendar/parse：贴上学术日历文字或图片（ilmu-vision），AI 抽出日期段让用户确认，不直接保存。图片模型未实测。
- 00:00 更新 client/cukup-api.ts（所有新 API 和类型）、mocks（state/today/habits/rewind/ingest/people/calendar，由 `scripts/mocks.ts` 用真引擎生成）、smoke 加 12 项 v2 检查（不调用 AI）、README。
- 00:05 验证：tsc 通过、30 个单元测试通过、next build 通过、migration 在本地 Postgres 跑两次都成功（reset_demo、notification 来源）。
- 00:10 发现队友 Chong Kai Li 已经在仓库里用 Next.js 做好网页版前端（PR #1-#3：首页、Milo、What-if、Planner、Records、Onboarding、设置）。把 v2 的两个 commit rebase 到最新 main 上，tsc、测试、next build 都通过，已推上 GitHub（41f177f、bda8e58）。仓库地址改为 Moyu0717/CukupAi。
- 00:12 加保护：数据库还没跑 migration 时，新表当空表处理，API 不会 500（dfc7b0e）。
- 待办：celine 在 Supabase SQL Editor 跑 `supabase/migrations/002_lifeline_v2.sql`，再在电脑上 git pull 后跑 `BASE_URL=https://cukup-ai.vercel.app npm run smoke`。
- 00:00 celine 要正常的原生手机 app（不内嵌网页）。写好 `docs/MOBILE_PLAN.md`：把队友的网页版逐页改写成 Expo 原生（mobile/ 文件夹），加常驻通知、widget、读通知。等确认。

## 2026-12-02
- 00:00 celine：backend 写完就先停，明天她跑 migration 后再验证；有空就帮忙写前端框架。
- 00:30 新增 `mobile/`：Expo SDK 58 原生 app 骨架（expo-router、TypeScript、网页版的配色和插图）。页面包括登录（邮箱+密码）、onboarding（含州）、首页（今天还能花、生命线图、即将到来的事件/生日/假期）、Milo 文字聊天 + 确认卡片、What-if + 时间倒流、记账（含通知来的待确认）、Planner（计划、生日、学术日历贴文字识别、公共假期）、设置（常驻通知开关、通知自动入账、模拟通知、登出、删除数据）。常驻通知已接（Android 锁屏可见）。tsc 通过，`expo export -p android` 打包成功。未在手机上实测。
- 待办：语音、widget、真实读通知、后台刷新（需要在 celine 电脑上编译测试）。
- 00:35 web 的 tsconfig 排除 mobile/，加 .vercelignore，避免 Vercel 编译网页时去检查手机代码（上一个 commit 的 Vercel 部署可能失败，旧版本不受影响）。next build 通过。
- 02:00 celine 跑了 migration 002。在她电脑上 git pull 到 d975261（本地 package-lock 的改动先 stash 了），用线上环境跑 smoke：26/26 全部通过（含 12 项 v2：州、生日预留、日历、今日额度、时间倒流、通知解析和确认、OTP 忽略、假期 feed、删除数据）。m4a 语音还没测（没有 m4a 文件）。
- 02:20 ILMUcode 桌面版（Plan 模式、glm-5.3）审查 cukup-ai，只读，代码没被改动；先打了 tag backup-before-ilmu-review 和备份文件夹。15 条建议整理在 project files 的 ilmu-review-2026-12-02.md，等 celine 挑选。
- 02:30 celine：15 条全部修。
- 02:45 [ILMUcode #1-8, #13] 重写 `src/lib/notify.ts`：银行 SMS 的 DR/CR、DuitNow / QR、余额不当金额（取第一个非 "balance/baki" 的 RM）、钱包充值忽略、approved/berjaya/diluluskan/sent to/transaksi/pindahan dana、"Pindahan … dari …" = 收入、标题里的商家、分类关键词加 \b（不再把 business 当 bus、yesterday 当 yes）、校园商家（KK Mart、kantin、bazar、yuran、各大学）。新增 7 组测试，全部用 ILMUcode 给的真实例句。
- 02:50 [#14] 新增 `src/lib/lang.ts`：按用户消息判断中文/马来文/英文，Milo 的追问和备用回答跟着用户语言。
- 03:00 [#12] 常驻通知文字支持马来文/中文（profile.language = ms / zh）；mobile 加 `src/lib/i18n.ts`（英文/马来文），首页、分页、设置已接上，设置里加「Bahasa Melayu」开关。
- 03:05 [#9] 学术日历加 kind=holiday，用户可自己加州政府临时宣布的假期，算作公共假期。[#15] parseIcs 上限改 31 天并在异常时警告，去掉多余的 next.revalidate。
- 03:10 [#10] profile 加 income_cadence（monthly / semester）；semester 且没填下次收入时，用下个学期开学日当下次收入（PTPTN）。mobile onboarding 加选择。[#11] 新增 ramadan 日子类型（从假期 feed 的 Hari Raya 往前推 30 天，或用 Awal Ramadan）；单笔大于 max(RM50, 3×日均估计) 的开销不算进习惯（例如回乡车票）。
- 03:15 新增 `supabase/migrations/003_review_fixes.sql`（本地 Postgres 跑两次通过）。tsc（web + mobile）、41 个测试、next build 全部通过。需要 celine 在 Supabase 跑 003。

## 2 Dec (afternoon)
- Verified prod after migration 003: smoke 30/30 PASS on celine's PC (pulled to 676d41b; stashed local package-lock as "lock before pull 2 Dec").
- PC Android check: SDK present at %LOCALAPPDATA%\Android\Sdk; ANDROID_HOME unset, adb not on PATH, no JDK. Needs JDK 17 + env vars before `npx expo run:android`.
- Mobile: Milo voice input (expo-audio m4a → /api/transcribe), mobile/src/lib/voice.ts.
- Mobile: home-screen widget "TodayBudget" (react-native-android-widget; src/widget/), background refresh every ~30 min (expo-background-task; src/lib/background.ts) updating the ongoing notification + widget, last value cached in AsyncStorage. New entry mobile/index.ts registers the widget handler. Added mobile/.npmrc legacy-peer-deps=true (react-dom peer conflict in SDK 58).
- PC env: winget blocked by the device permission check; celine to install JDK 17 + set JAVA_HOME/ANDROID_HOME/PATH herself. AVD Pixel_8 (android-37.2) exists.
- Mobile: real notification reading (react-native-android-notification-listener headless task; src/lib/notification-listener.ts). Only the 15 FINANCE_APPS packages are sent to /api/ingest/notification; everything else stays on the phone. Settings gets "Allow notification access". app.json: allowBackup false (library manifest), READ_PHONE_STATE blocked.
- Mobile: planner reads an academic calendar from a photo/screenshot (expo-image-picker base64 → /api/calendar/parse, vision model).

## 2 Dec (night)
- Backend password reset: POST /api/auth/forgot-password { email } (no auth; Supabase resetPasswordForEmail, redirectTo origin/reset-password; always 200 { ok: true } so registered emails can't be probed) and POST /api/auth/reset-password { password } (Bearer = recovery session token; PUT {SUPABASE_URL}/auth/v1/user directly, 400/401 with Supabase's message). Shared helpers requestPasswordReset() / resetPassword() in src/lib/client.ts for the web UI. README: both routes in the API table + note that the Supabase Auth redirect allowlist needs https://cukup-ai.vercel.app/reset-password.
- Onboarding dates: normalizeDate() in src/lib/dates.ts accepts YYYY-M-D, YYYY/M/D and D/M/YYYY (Malaysian order) → strict YYYY-MM-DD, null when invalid. Used for next_income_date in /api/onboarding and PATCH /api/profile (still 400 with a clear message). 5 new tests in dates.test.ts; suite at 57.
- Income range: migration 005_income_range.sql (profiles.income_min_sen / income_max_sen bigint, >=0, min<=max). /api/onboarding and PATCH /api/profile take income_min/income_max in RM (400 when min>max); profileOut returns them. Lifeline: with no next_income_date but income_min set, credit the low end on the 1st of each month inside the horizon; with a date but no next_income amount, use income_min as the amount. 3 new lifeline tests; suite at 60. Needs 005 run in Supabase.

## 3 Dec
- Review fixes on c8fc696: (1) a stale (past) next_income_date no longer suppresses the income range — the monthly 1st credit now applies whenever there's no FUTURE income date; (2) migration 006_reset_demo_income_range.sql redefines reset_demo to also clear income_min_sen/income_max_sen (and re-applies 004's PUBLIC revokes); (3) forgot-password redirect origin pinned to NEXT_PUBLIC_SITE_URL or VERCEL_PROJECT_PRODUCTION_URL in production, request origin only in dev — the recovery link carries the access token; (4) resetPasswordForEmail errors are logged server-side, response stays { ok: true }; (5) PATCH /api/profile with only one end of the income range now 400s on min>max against the stored other end instead of the DB constraint's 500.
- Mobile: new Expo config plugin mobile/plugins/withoutNotificationBootReceiver.js removes react-native-android-notification-listener's BootUpReceiver from the merged manifest (tools:node="remove" stub pushed from the app manifest). It crashed the app on first open after reboot on Android 15+ (ForegroundServiceDidNotStartInTimeException); the boot receiver is unnecessary — notifications are only read while the app runs. Verified with expo config --type introspect.

## 3 Dec (afternoon, backend)
- CRUD + Milo tools batch (pull ee5b906 first; touched only src/lib, src/app/api, supabase, docs — no page.tsx / components / mobile).
- (B4) birthdayEvents: a people row with relation "custom" (yearly item like an anniversary or subscription) now keeps its own name as the Lifeline event; other relations still show "<name> birthday". Person interface gained optional relation.
- (C5) PATCH /api/people/:id — partial update of name / relation / birthday (MM-DD, YYYY-MM-DD, or birth_month+birth_day) / budget. New personPatch() in validate.ts; personArgs() is now built on it (same rules as before). 404 when the id is not the user's.
- (C6) DELETE /api/receivables/:id — deletes the reminder row only; no balance change (money already received via settle stays). 404 when not found.
- (C6b) PATCH /api/transactions/:id {amount?, category?, note?, occurred_on?/date?, type?} — new transactionPatch() in validate.ts (empty body / bad type / bad date 400; unknown categories fall back to "other"; null note/event_id clears). Migration 007_update_transaction.sql: update_transaction(p_id, p_type?, p_amount_sen?, p_category?, p_note?, p_occurred_on?, p_event_id?) RPC, security invoker, locks the row FOR UPDATE, reverses the old row's effect on profiles.balance_sen and events.paid_sen exactly like delete_transaction, applies the new values like add_transaction (paid_sen re-add when type=expense), auth.uid() on every statement, revoke from public + grant to authenticated like 004. ops.updateTransaction() calls it; the RPC's "transaction not found" maps to 404 via rpcError.
- (C6c) PATCH /api/profile accepts balance (RM, toSen with allowZero) -> profiles.balance_sen, for correcting the cash figure itself.
- (7a) record_transaction tool takes optional event_name: resolved to the user's closest planned event by case-insensitive name match (prefix matches first, shortest name wins) and passed to add_transaction as p_event_id, so the payment counts towards the event's paid amount. No match = no event (same as before).
- (D7) New Milo tools, all through the same pending-action confirm card flow: delete_transaction (id from the prompt's recent-transactions list, or "last" = most recent; proposal stores the id + a human label, confirm calls the existing delete_transaction RPC), cancel_event (by name -> events.status cancelled), add_yearly_item (name, month, day, budget, relation default custom -> people; tool params month/day mapped to birth_month/birth_day), delete_receivable (by who, fuzzy like settle). propose() stays pure; WRITE_TOOLS and the system prompt (now lists recent transactions with ids, yearly items, and when to use each new tool) updated. Confirm step dispatches via new ops: createPerson, updateEvent, deleteReceivable. applyToSnapshot previews: delete puts the money back, cancel frees the reservation, delete_receivable drops the row. lang.ts gained noTransaction/manyTransactions/noEvent/manyEvents/noReceivableToDelete in zh/ms/en.
- (E9) POST /api/chat accepts optional persona in ["gentle","sassy","coach"]: PERSONAS + personaLine() add one tone line to the system prompt; unknown values are ignored.
- loadSnapshot now also fetches the 20 most recent transactions (recentTxs) for the prompt and delete_transaction.
- Tests: 21 new (milo.test.ts D7/7a/E9, validate.test.ts transactionPatch/personPatch/personArgs/balance, habits.test.ts custom-name) — suite 81, all pass; npx tsc --noEmit clean. README API table + setup instructions updated; needs 007 run in Supabase. Nothing committed yet, waiting for celine's review.

## 3 Dec (evening, review fixes)
- Live-tested the new backend on production (throwaway users + DELETE /api/me): PATCH /api/transactions (balance delta and event paid_sen both correct), DELETE /api/receivables, PATCH /api/people, PATCH /api/profile balance, and the five new chat flows with confirms. 007 has been run in Supabase; smoke 30/30, suite 81/81 at that point.
- Four fixes from that review (milo.ts / tools.ts / lang.ts only):
  1. describeAction(record_transaction) now takes the snapshot and adds `plan: "<event name>"` (plus event_id) so the confirm card shows "RM150 -> KL trip"; null when unlinked.
  2. add_yearly_item: tool description tells the model to give the person's/item's name only ("Mum", not "Mum's birthday"), and propose() strips a trailing "(’s) birthday" (case-insensitive) as a belt-and-braces fix — no more "Mum's birthday birthday" on the Lifeline.
  3. record_transaction tool description: always pick the closest category (trip/plan spending -> transport or entertainment, not other).
  4. destructiveFallback(): when the model's reply to delete_transaction / cancel_event / delete_receivable is generic (doesn't name the note, RM amount, event or person), it's replaced by a fixed reply that does ("Delete this entry? expense RM12.5 food "lunch" on 2026-12-01"), in zh/ms/en (new lang.ts strings). The delete proposal now also carries note + amount_sen for that match.
- Mobile-card compatibility (celine's two details, backend only): describeAction(add_yearly_item) returns birth_month / birth_day / budget_sen (sen) alongside the web's month/day/budget, so the mobile card stops showing blanks; the mobile card hides *_id keys, hence the plain `plan` key above.
- Tests: 6 new/updated (plan key, mobile yearly-item keys, birthday stripping, destructive fallbacks) — suite 87/87, tsc clean. Not committed, waiting for review.

## 3 Dec (night, backend review fixes)
- Five fixes from the review of the CRUD/Milo batch (only src/lib, src/app/api, supabase, docs; no page.tsx / components / mobile):
  1. (bugs 1+4) PATCH /api/transactions/:id could not clear note or unlink event_id — the 007 RPC coalesced null away. Migration 008_update_transaction_clear.sql drops the 007 function and recreates update_transaction with p_clear_note / p_clear_event (both boolean, default false): note = case when p_clear_note then null else coalesce(p_note, old.note) end, same for event_id. The final values are computed BEFORE the reversal, so the old event is un-paid and the final event re-paid whatever changed (link swap, expense->income, unlink). Still security invoker, auth.uid() on every statement, FOR UPDATE row lock, revoke from public + grant to authenticated. transactionPatch() sets clear_note for note null/"" and clear_event for event_id null; ops.updateTransaction forwards them as p_clear_note / p_clear_event.
  2. (bug 2) ops.updateTransaction now runs the same clearArrivedIncome check as recordTransaction, against the RPC's returned row: an edit that makes the row income (or moves it onto/after the income date) can no longer double-count the money (balance + projected flow).
  3. (bug 3) Deleting a recorded income no longer leaves the next-income projection cleared. Simplest correct fix, no new columns: deleteTransaction reads the row first, then (income + profile has NO next_income_date) restores next_income_date = min(occurred_on, today) and next_income_sen = the income's amount. A user-set date is never overwritten, and the inferNextIncome "past date" fix (3 Dec morning) already keeps the Lifeline honest: amount survives, horizon falls back to 14 days, and semester cadence re-derives from the next term. Restoring via the Milo confirm card gets it too (same ops function). Best effort like clearArrivedIncome: a failed profile update is logged, never fatal.
  4. (bug 5) /api/cron/keepalive returns 401 when CRON_SECRET is unset and VERCEL_ENV === 'production' (an unset secret previously made the route fully public). Dev is unchanged (open without a secret — Vercel Cron on the free plan cannot send the header), a set secret still requires Bearer matching.
- deleteTransaction now 404s on a missing/foreign id before calling the RPC (row read doubles as the restore input; the RPC's own not-found path stays for races).
- Tests: 8 new — validate (null note/event_id set the clear flags), ops (flags forwarded to the RPC; edit-to-income still clears the projection; income delete restores date+amount, leaves a user-set date alone, expense never restores, future date capped at today, missing id = 404 with no RPC), keepalive (open in dev, 401 in prod without secret, 401 with wrong secret). Suite 95/95, npx tsc --noEmit clean. Needs 008 run in Supabase. Not committed, waiting for celine's review.
