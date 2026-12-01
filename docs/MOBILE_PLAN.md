# CukupAI 手机 app 框架（Expo 原生，不内嵌网页）

状态：**待确认**。目标：把队友已做好的网页版（Next.js，`src/app/*`）改写成原生 Expo app。设计、配色、插图和流程不变，backend 也不变。

## 1. 放哪里、怎么跑
- 仓库新文件夹 `mobile/`（Expo + TypeScript + expo-router），不动网页代码。网页版继续当 ILMU 要的 live link。
- 开发：在电脑上 `cd mobile && npm install && npx expo run:android`（Android 模拟器或手机）。widget、读通知不能用 Expo Go。
- 打包：`eas build -p android --profile preview` 出 APK（需要 Expo 账号，由你们自己注册）。

## 2. 网页 → 原生 对照
| 网页（现有） | 原生（mobile/） | 说明 |
|---|---|---|
| `src/app/welcome`、`signin` | `app/welcome.tsx`、`app/signin.tsx` | 网页用 magic link，手机改用**邮箱 + 密码**（magic link 在 app 里跳转麻烦） |
| `src/app/onboarding` | `app/onboarding.tsx` | 加「所在州」选择 |
| `src/app/home` | `app/(tabs)/index.tsx` | 加大字「今天还能花」（/api/today）、生日/假期提示 |
| `src/app/milo` | `app/(tabs)/milo.tsx` | 录音用 expo-audio（m4a），上传 /api/transcribe；新增时间倒流结果卡片 |
| `src/app/what-if` | `app/(tabs)/what-if.tsx` | 加「时间倒流」分页 |
| `src/app/planner` | `app/(tabs)/planner.tsx` | 加学术日历、生日、公共假期 |
| `src/app/records` | `app/(tabs)/records.tsx` | 加通知来的待确认记录（/api/actions） |
| `src/app/settings` | `app/settings.tsx` | 加常驻通知开关、通知自动入账、读通知授权、模拟通知按钮 |
| `src/components/ui.tsx`、`icons.tsx`、`illustrations.tsx` | `components/ui.tsx`、`icons.tsx`（react-native-svg） | 同样的 Card / Pill / Button / ProgressBar / Hero / 底部导航 |
| `public/assets/cukup/*.webp` | `assets/cukup/*.webp` | 直接复制 |
| `src/lib/client.ts`、`app-shell.tsx` | `lib/api.ts`（基于 `client/cukup-api.ts`）、`lib/session.tsx` | session 存在 expo-secure-store |
| `src/lib/preview.ts` | `lib/preview.ts` | 没登录时的预览数据，沿用 |

## 3. 原生功能
| 功能 | 做法 |
|---|---|
| 常驻通知（锁屏可见） | expo-notifications，Android 常驻通知，内容来自 /api/today 的 `notification`；记账后、打开 app 时、后台每 15–30 分钟刷新（expo-background-task） |
| 桌面 widget | react-native-android-widget：今天还能花 + 状态颜色，点开进首页 |
| 读银行/钱包通知 | 通知监听原生模块（Expo config plugin），只转发已知钱包/银行 app 的通知到 /api/ingest/notification；设置页引导开启「通知使用权」 |
| 模拟通知 | 设置页按钮 → /api/ingest/notification `{sample}`，demo 用 |

## 4. 顺序（谁写待定）
1. 项目骨架、登录、session、底部导航、UI 组件、插图 → 首页
2. Milo（文字 + 语音 + 确认卡片）
3. What-if + 时间倒流、记账、Planner（日历/生日/假期）、设置
4. 常驻通知 → widget → 读通知
5. 在你电脑上跑模拟器测试，打包 APK

## 5. 风险
- 读通知和 widget 需要原生代码，我这边没有 Android SDK，只能你在电脑上编译测试，来回会慢一点。
- m4a 语音要先测 ILMU ASR。
- 网页版和手机版两套 UI，以后改设计要改两处。
