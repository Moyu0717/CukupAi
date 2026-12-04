// One place for the backend base URL; the Expo env var overrides the deployed default.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://cukup-ai.vercel.app";
