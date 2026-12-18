import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { az } from './locales/az';
import { en } from './locales/en';
import { ru } from './locales/ru';
import {
  FALLBACK_LANGUAGE,
  SUPPORTED_LANGUAGES,
  browserLanguages,
  initialLanguage,
  storeLanguage,
  type Language,
} from './languages';

export const resources = {
  ru: { translation: ru },
  en: { translation: en },
  az: { translation: az },
} as const;

export interface CreateI18nOptions {
  /** The browser's preferred languages; default `navigator.languages`. */
  languages?: readonly string[];
  /** Where the chosen language is remembered; default `window.localStorage`. */
  storage?: Storage;
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * A ready i18next instance: the remembered choice of this browser, else the first supported
 * browser language, else English. Each call makes a new instance (one per app, one per test).
 */
export function createI18n(options: CreateI18nOptions = {}): I18n {
  const storage = options.storage ?? defaultStorage();
  const lng = initialLanguage(options.languages ?? browserLanguages(), storage);
  const instance = i18next.createInstance();
  instance.use(initReactI18next).init({
    resources,
    lng,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  instance.on('languageChanged', (language) => setDocumentLanguage(language));
  setDocumentLanguage(lng);
  (instance as I18nWithStorage)[STORAGE] = storage;
  return instance;
}

const STORAGE = Symbol('hub.languageStorage');
type I18nWithStorage = I18n & { [STORAGE]?: Storage };

function setDocumentLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

/** Applies a language at once and remembers it in this browser. */
export async function chooseLanguage(instance: I18n, language: Language) {
  storeLanguage(language, (instance as I18nWithStorage)[STORAGE]);
  await instance.changeLanguage(language);
}
