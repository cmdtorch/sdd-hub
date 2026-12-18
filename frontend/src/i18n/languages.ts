export const SUPPORTED_LANGUAGES = ['ru', 'en', 'az'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Used when none of the browser's preferred languages is supported. */
export const FALLBACK_LANGUAGE: Language = 'en';

/** The `localStorage` key holding the language chosen with the switcher. */
export const LANGUAGE_STORAGE_KEY = 'hub.language';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** The first of the preferred languages ("ru-RU", "en") that the Hub supports; otherwise English. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (isLanguage(base)) return base;
  }
  return FALLBACK_LANGUAGE;
}

function readStored(storage: Storage | undefined): Language | null {
  try {
    const value = storage?.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

/** The language for a visit: the stored choice of this browser, else the browser's preference. */
export function initialLanguage(preferred: readonly string[], storage?: Storage): Language {
  return readStored(storage) ?? detectLanguage(preferred);
}

export function storeLanguage(language: Language, storage?: Storage) {
  try {
    storage?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage may be disabled (private mode); the choice then lasts for this page only.
  }
}

export function browserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  if (navigator.languages && navigator.languages.length > 0) return navigator.languages;
  return navigator.language ? [navigator.language] : [];
}
