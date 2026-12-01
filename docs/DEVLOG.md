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
