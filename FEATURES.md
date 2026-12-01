# CukupAI 最终功能清单（P0）

一句话：CukupAI 告诉大学生「我的钱还能撑几天、今天能放心花多少、买这个之前会怎样」，用户用说话或打字跟 Milo 沟通。

演示闭环：**说一句话 → 确认卡片 → 生命线变化 → What-if → 钱到账后恢复**

## 保留的功能

| # | 功能 | 做什么 | 状态 |
| --- | --- | --- | --- |
| 1 | Financial Lifeline | 按日推算到下次收入为止的余额，算出 safe-to-spend（用期间最低点）、风险日、缺钱日 | 后端完成，9 个测试 |
| 2 | Milo 对话 | 一句话 → AI 选工具 → 后端校验 → 确认卡片，并预览「Safe to spend RM200 → RM50」 | 后端完成，ILMU 测试 5/5 正确 |
| 3 | 确认后才写入 | AI 提议的操作必须由用户按确认才执行，重复按也不会执行两次 | 后端完成 |
| 4 | What-if 模拟 | 「买 RM100 的鞋呢？」对比朋友准时还和迟还两种情况，不改真实记录 | 后端完成 |
| 5 | 未来活动 | 比赛、旅行等计划，只预留还没付的部分；可以改预算、改期、取消 | 后端完成 |
| 6 | 待收款 | 朋友欠款、退款。到账前不算现金，到账后余额增加，可以部分还款 | 后端完成 |
| 7 | 手动录入 | 支出、收入的增删，余额在数据库事务里同步更新，10 分钟内重复会提醒 | 后端完成 |
| 8 | 语音输入 | 录音 → ILMU ASR 转文字（备用 Groq Whisper，再备用浏览器识别） | 后端完成，待前端录音 |
| 9 | Onboarding | 余额、每日必要开销、应急储备、下次收入日 | 后端完成 |
| 10 | Demo 重置 | 一键恢复 RM450、RM25/天、Ali 欠 RM80，用来拍视频 | 后端完成（需 `ALLOW_DEMO_RESET=1`） |
| 11 | 防休眠 | Vercel Cron 每天 ping 一次，免费的 Supabase 不会被暂停 | 后端完成 |

## Milo 的 5 个工具

| 工具 | 例句 | 需要确认 |
| --- | --- | --- |
| `record_transaction` | 「我刚刚吃饭花了 RM8」 | 要 |
| `create_event` | 「下星期 7 号去 KL 比赛，大概 RM150，还没付」 | 要 |
| `create_receivable` | 「我帮 Ali 付了 RM30，他星期五还」（同时记一笔支出） | 要 |
| `settle_receivable` | 「Ali 刚刚还我 RM30 了」 | 要 |
| `simulate` | 「如果我现在买 RM100 的鞋呢？」 | 不用（只算不写） |

缺日期、金额或付款状态时，Milo 会追问，不会自己猜。

## API（给前端）

全部需要 `Authorization: Bearer <Supabase token>`，金额单位都是 RM。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/api/onboarding` | 建立或更新个人资料 |
| GET | `/api/state` | 首页需要的全部数据 |
| GET | `/api/lifeline?extra=100&onTime=1` | What-if（只读） |
| GET/POST | `/api/transactions`，DELETE `/api/transactions/:id` | 支出、收入 |
| GET/POST | `/api/events`，PATCH `/api/events/:id` | 未来活动 |
| GET/POST | `/api/receivables`，POST `/api/receivables/:id/settle` | 待收款 |
| POST | `/api/chat` | 跟 Milo 对话，返回 `actions` 数组、`preview` 或 `simulation` |
| POST | `/api/actions/:id/confirm`、`/reject` | 确认或拒绝 Milo 的提议 |
| POST | `/api/transcribe` | 音频 → 文字 |
| POST | `/api/demo/reset` | 重置 demo 数据 |
| GET | `/api/cron/keepalive` | 每日防休眠 |

## AI 分工（省 token）

| 用途 | 模型 |
| --- | --- |
| 理解、调用工具 | `ilmu-glm-5.3-flash`（备用 Gemini） |
| 解释模拟结果 | `ilmu-glm-5.3-flash` |
| 语音转文字 | `ilmu-asr-v4.2`（备用 Groq Whisper） |

LLM 不负责算钱，所有金额都由测试过的代码计算。

## 已砍掉（写进 Roadmap）

收据识别、读取付款通知、唤醒词和后台监听、Lifestyle Learning、Root Cause 归因、主动推送提醒、助手性格设置、多账户、银行接入、语音修改或取消记录（P0 先在页面手动改）。

## 还没做

- 前端页面：Home、Milo、What-if、Records / Planner（队友负责）
- Supabase 项目和 Vercel 部署（需要你的账号）
- 找真实用户试用，并收集截图或引言（ILMU 提交要用）
