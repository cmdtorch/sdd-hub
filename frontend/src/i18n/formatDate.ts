import { useTranslation } from 'react-i18next';
import { FALLBACK_LANGUAGE, isLanguage, type Language } from './languages';

/** Intl locales per interface language: English writes "19 December", not "December 19". */
const DATE_LOCALES: Record<Language, string> = {
  ru: 'ru-RU',
  en: 'en-GB',
  az: 'az-Latn-AZ',
};

export function dateLocale(language: string): string {
  return DATE_LOCALES[isLanguage(language) ? language : FALLBACK_LANGUAGE];
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Day and month in the language: "19 December", "19 декабря", "19 dekabr". */
export function formatDayMonth(value: Date | string | number, language: string): string {
  return new Intl.DateTimeFormat(dateLocale(language), { day: 'numeric', month: 'long' }).format(toDate(value));
}

/** Day, month and year in the language: "19 December 2026". */
export function formatFullDate(value: Date | string | number, language: string): string {
  return new Intl.DateTimeFormat(dateLocale(language), { day: 'numeric', month: 'long', year: 'numeric' }).format(
    toDate(value),
  );
}

/** Formats with the current interface language; re-renders when the language changes. */
export function useFormatDate() {
  const { i18n } = useTranslation();
  const language = i18n.language;
  return (value: Date | string | number) => formatDayMonth(value, language);
}
