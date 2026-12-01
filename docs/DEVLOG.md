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
