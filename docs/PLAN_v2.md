# CukupAI 生命线 v2 框架（backend）

状态：**已全部完成并上线**（Vercel + Supabase，smoke 26/26；migration 已到 `003`，含 `kind='holiday'`、`income_cadence`、Ramadan 日子类型）。前端已定 **Expo（React Native）**，网页版（live link）已上线，Android 版已在模拟器跑通。前端框架见 `FRONTEND_PLAN.md`，实现过程见 `DEVLOG.md`。

## 1. 数据库变更（新文件 `supabase/migrations/002_lifeline_v2.sql`，在 SQL Editor 跑一次）

| 变更 | 字段 | 用途 |
|---|---|---|
| profiles 加字段 | `country`（默认 MY）、`state_code`（如 MLK、JHR、KUL）、`break_daily_sen`（假期日均估计，可空）、`auto_record_notifications`（默认 false） | 地区假期、习惯模型的初始值、通知是否自动入账 |
| 新表 `calendar_periods` | id, user_id, kind（term / break / exam）, label, start_date, end_date | 学术日历 |
| 新表 `people` | id, user_id, name, relation, birth_month, birth_day, budget_sen | 生日开销 |
| 新表 `notification_events` | id, user_id, package, title, text, posted_at, hash（唯一）, parsed jsonb, action_id | 通知去重和留底 |
| transactions.source | 加 `notification` | 标记来自通知 |

每张表都开 RLS（只能读写自己的行），和现有表一样。

## 2. 计算逻辑（纯函数，可测试，AI 不参与算钱）

**日子类型** `dayType(date)`：假期（sem break）> 公共假期 > 上课日（平日 / 周末）。没设日历时，全部按上课日算。

**习惯模型** `src/lib/habits.ts`：
- 取最近 60 天的支出，不算挂在事件上的支出（事件另外预留）。
- 按日子类型分 4 组（上课平日、上课周末、假期、公共假期），每组算日均。
- 和 onboarding 的估计值混合：`(估计值 × 7 + 实际总额) / (7 + 实际天数)`。数据少时靠估计，数据多了靠真实花费。
- 另外输出各类别的日均（食物、交通……），给前端展示。

**引擎升级** `project()`：每天的开销从固定值改成「按日期查表」（`daily_sen_by_date`），没有就用旧的固定值，旧测试不受影响。生日自动变成当年的虚拟事件，预算进入预留。

**今天能花多少**：
- `今天额度 = 今天的预测花费 + 空余钱 ÷ (距下次收入天数 + 1)`
- 空余钱 = 预测最低余额 − 紧急储备，可以是负数。负数时每天额度会自动变少。
- `今天还能花 = 今天额度 − 今天已花`

## 3. 新 API

| API | 作用 |
|---|---|
| `GET /api/today` | 今天额度、已花、还能花、状态（ok / tight / over）、离收入几天，外加一段现成的通知文字（给常驻通知、widget、锁屏用） |
| `GET /api/habits` | 各组日均、各类别日均、数据天数 |
| `GET/POST /api/calendar`，`DELETE /api/calendar/[id]` | 学术日历增删查 |
| `POST /api/calendar/parse` | 贴上学术日历的文字或图片，AI 抽出日期段让用户确认，不直接保存。图片走 ilmu-vision，算加分项 |
| `GET /api/holidays?from=&to=` | 按用户的国家 / 州返回公共假期 |
| `GET/POST /api/people`，`DELETE /api/people/[id]` | 生日 |
| `GET /api/rewind?transaction_id=` 或 `?category=food&days=30` | 时间倒流：把钱加回去重算，对比缺钱日期、每日额度、多撑几天 |
| `POST /api/ingest/notification` | 收手机通知的文字，解析成一笔待确认记录（或按设置自动入账） |
| Milo 新工具 `rewind` | 语音问「如果上周没买奶茶会怎样」 |

`/api/state` 会多带 `today` 和 `habits`，首页一次拿齐。

## 4. 假期数据

- 马来西亚：用 Google 公共假期日历（各州假期有标注）生成一份静态 JSON（2026–2027），放进仓库，人工抽查后再用。不在运行时依赖外部服务。
- 其他国家：目前只支持马来西亚，其他国家以后再加。
- 风险：container 访问不到 Google 日历，需要在你电脑上跑一次生成脚本。

## 5. 通知解析

- 先用规则解析：认金额 `RM12.50`，认方向（paid / debited / pembayaran = 支出；received / credited / terima = 收入），认商家（to / at / kepada 后面的字），再按商家关键词猜类别。
- OTP / TAC 一类的验证码通知直接忽略。
- 已知钱包或银行 app（TNG、MAE、CIMB OCTO、Grab、ShopeePay）规则解析不出来时，才调用 flash，以省 token。
- 默认生成待确认记录，用户点确认才入账，沿用现有的确认机制。
- 手机端只有 Android 能读通知。另外做一个「模拟通知」样例，demo 时用。

## 6. 顺序与工作量（backend 约 2 天）

1. migration + 习惯模型 + 引擎升级 + `/api/today`
2. 日历、假期、生日
3. 时间倒流（API + Milo 工具）
4. 通知解析
5. 单元测试、更新 smoke、更新 client/cukup-api.ts 和 mocks，推 GitHub，在 Vercel 上验证

每步完成都写进 `docs/DEVLOG.md`。

## 7. 给 Expo 的配合
- 网页版的域名要加进 Vercel 环境变量 `ALLOWED_ORIGINS`（CORS）。手机 app 没有 CORS 问题。
- 语音：Android 录音是 m4a，ILMU ASR 之前只验证过 webm，开工时先测 m4a。
- 每个新 API 都会先放 mock JSON 到 `mocks/`，前端不用等 backend 做完。
