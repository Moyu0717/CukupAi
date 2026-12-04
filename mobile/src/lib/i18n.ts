import { useSession } from "./session";
import { DICTS, type Strings, langOf } from "./i18n-dicts";

// Pure dictionaries and helpers live in i18n-dicts.ts (no imports) so headless code
// (widget, background task, notifications) can use them without a cycle through session.
// This file only adds the React hook and re-exports everything, so screen imports of
// "@/lib/i18n" keep working unchanged.
export { DICTS, langOf } from "./i18n-dicts";
export type { Lang, Strings } from "./i18n-dicts";

// English / Bahasa Melayu / Simplified Chinese strings (ILMUcode review #12). Language = profile.language ("ms" = Malay, "zh" = Chinese).
/** Selectable app languages; "zh" = Simplified Chinese, others fall back to English. */
export const LANGS: [string, string][] = [
  ["mixed", "English"],
  ["ms", "Bahasa Melayu"],
  ["zh", "中文"],
];

export function useT(): Strings {
  const { state } = useSession();
  const lang = state?.profile.language;
  return DICTS[langOf(lang)];
}
