# CukupAI 前端框架（Expo）

给前端队友。backend 已上线：https://cukup-ai.vercel.app（API 列表见仓库 README.md），v2 新 API 见 `PLAN_v2.md`。

## 1. 技术栈
| 用途 | 选择 |
|---|---|
| 框架 | Expo（最新 SDK）+ TypeScript + expo-router |
| 登录 | `@supabase/supabase-js` + AsyncStorage（邮箱密码，已关邮件确认） |
| 调 API | 直接复制仓库里的 `client/cukup-api.ts`：`createCukupApi({ baseUrl, getToken })`，token 从 supabase session 拿 |
| 图表 | react-native-svg（或 victory-native）画生命线余额曲线 |
| 录音 | expo-audio，录完上传 `/api/transcribe` |
| 常驻通知（锁屏也看得到） | expo-notifications，Android 设 sticky/ongoing，可在设置里关 |
| 桌面 widget | react-native-android-widget（需要 dev build） |
| 读银行/钱包通知 | react-native-android-notification-listener（需要 dev build，仅 Android） |
| 后台刷新 | expo-background-task，定时拉 `/api/today` 更新通知和 widget |
| 打包 | EAS Build 出 APK；`npx expo export -p web` 出网页版放 Vercel |

注意：widget、读通知不能用 Expo Go，要 `npx expo run:android`（dev build），可以在电脑的 Android 模拟器上跑。前几天先用 Expo Go 做页面，最后再加这两个。

App 只调 Vercel 上的 API，**不要直接读写 Supabase 的表**（只用 Supabase 登录）。金额 API 都用 RM，日期是 YYYY-MM-DD。

## 2. 页面
| 页面 | 内容 | 用到的 API |
|---|---|---|
| 登录/注册 | 邮箱+密码 | supabase auth |
| Onboarding | 余额、每日开销估计、紧急储备、下次收入日期和金额、所在州 | `POST /api/onboarding` |
| 首页（生命线） | 大字「今天还能花 RMxx」、状态颜色、余额曲线、风险日/缺钱日、近期事件、别人欠的钱 | `GET /api/state`（含 today） |
| Milo 聊天 | 文字 + 麦克风；AI 提议的动作显示成卡片，点「确认」才入账 | `/api/chat`、`/api/transcribe`、`/api/actions/[id]/confirm|reject` |
| What-if / 时间倒流 | 滑块「如果多花 RMx」；交易列表里点一笔「如果没买」看影响 | `GET /api/lifeline?extra=`、`GET /api/rewind` |
| 记账 | 交易列表、手动新增、删除；通知来的待确认记录 | `/api/transactions` |
| 日历 | 学术日历（上课/假期/考试段，可贴文字自动识别）、公共假期、生日 | `/api/calendar`、`/api/calendar/parse`、`/api/holidays`、`/api/people` |
| 设置 | 常驻通知开关、通知自动入账开关、读通知授权、删除我的数据 | `PATCH` profile、`DELETE /api/me` |

## 3. 手机功能怎么接
- **常驻通知**：拉 `/api/today`，用返回的 `notification.title/body` 显示一条不能划掉的通知；用户关掉开关就取消。
- **widget**：显示今天还能花多少 + 状态颜色，点进去打开首页。
- **读通知**：拿到银行/钱包通知后，把 `{package, title, text, posted_at}` 发到 `POST /api/ingest/notification`，返回的待确认记录在 app 里提示用户确认。设置页要引导用户打开「通知使用权」。
- **模拟通知**：设置页放一个 demo 按钮，发一条样例文字到同一个 API，录 demo 用。

## 4. 时间表（截止 7 Dec 晚完成）
| 日期 | 前端 | backend（celine） |
|---|---|---|
| 2 Dec | 建项目、登录、onboarding、首页（先用 `mocks/`） | /api/today、习惯模型 |
| 3 Dec | Milo 聊天 + 语音 + 确认卡片 | 日历、假期、生日 |
| 4 Dec | What-if、时间倒流、记账页 | 时间倒流、通知解析 |
| 5 Dec | 日历页、设置页、常驻通知 | 测试、mock、部署 |
| 6 Dec | dev build：widget + 读通知；**找一位同学真实使用并截图** | 修 bug |
| 7 Dec | 打包 APK、导出网页版、录 2 分钟 demo | 提交材料 |

**一定要做到的（demo 核心）**：首页今天额度 + 生命线曲线、Milo 语音记账并确认、时间倒流、常驻通知。widget 和真实读通知是加分项，来不及就用模拟通知。

## 5. 开发小提示
- `mocks/*.json` 是真实 API 的返回格式，先用它们做页面。
- 网页版域名确定后告诉 celine，加进 `ALLOWED_ORIGINS`。
- 可以用 demo 重置（`POST /api/demo/reset`）把账号恢复成 demo 数据。
