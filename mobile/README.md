# CukupAI mobile (Expo, Android)

Native app for the same backend as the web version (https://cukup-ai.vercel.app). Expo SDK 58, expo-router, TypeScript.

## Run
```bash
cd mobile
npm install
cp .env.example .env        # fill EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo run:android        # Android emulator or phone (dev build; needs Android Studio SDK)
```
Plain screens also work in Expo Go (`npx expo start`), but the ongoing notification, widget and notification reading need the dev build.

## Structure
- `src/app/` screens: `signin`, `onboarding`, `(tabs)/index` (home), `planner`, `milo`, `what-if` (incl. time rewind), `records`, `settings`
- `src/lib/cukup-api.ts` copy of `../client/cukup-api.ts` (`npm run sync-client` after backend changes)
- `src/lib/today-notification.ts` ongoing "RMxx left for today" notification (also shows on the lock screen)
- `src/components/` UI kit in the web app's botanical palette, Lifeline chart

## Still to do
- Voice for Milo (expo-audio → `/api/transcribe`)
- Home-screen widget (react-native-android-widget)
- Reading bank / e-wallet notifications (native listener → `/api/ingest/notification`); the Settings page has a "simulate" button meanwhile
- Background refresh of the ongoing notification (expo-background-task)
- Calendar from a photo (expo-image-picker → `/api/calendar/parse`)
