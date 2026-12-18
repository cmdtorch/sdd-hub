import { useTranslation } from 'react-i18next';
import { dateLocale } from '../../i18n';

function strip(text: string): string {
  // Russian short months end with a dot ("дек."); the mockups write them without it.
  return text.replace(/\.(?=,|$)/, '');
}

/** "12 Dec, 15:10" in the language. */
export function dayMonthTime(value: string, language: string): string {
  const format = new Intl.DateTimeFormat(dateLocale(language), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return strip(format.format(new Date(value)));
}

/** "19 Dec" in the language. */
export function dayMonthShort(value: string, language: string): string {
  return strip(new Intl.DateTimeFormat(dateLocale(language), { day: 'numeric', month: 'short' }).format(new Date(value)));
}

/** "5 minutes ago", "3 days ago" in the language: whole minutes, hours or days since `value`. */
export function timeAgo(value: string, language: string, now: Date = new Date()): string {
  const format = new Intl.RelativeTimeFormat(dateLocale(language), { numeric: 'always' });
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return format.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return format.format(-hours, 'hour');
  return format.format(-Math.floor(hours / 24), 'day');
}

/** "N days ago" for a whole number of days. */
export function daysAgo(days: number, language: string): string {
  return new Intl.RelativeTimeFormat(dateLocale(language), { numeric: 'always' }).format(-days, 'day');
}

/** The formatters with the current interface language. */
export function useFormats() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return {
    language,
    dayMonthTime: (value: string) => dayMonthTime(value, language),
    dayMonthShort: (value: string) => dayMonthShort(value, language),
    timeAgo: (value: string) => timeAgo(value, language),
    daysAgo: (days: number) => daysAgo(days, language),
    /** "240 KB": bytes under 1 KB, KB under 1 MB, then MB with one decimal. */
    size: (bytes: number) => {
      if (bytes < 1024) return t('change.size.b', { n: bytes });
      if (bytes < 1024 * 1024) return t('change.size.kb', { n: Math.round(bytes / 1024) });
      const mb = Math.round((bytes / (1024 * 1024)) * 10) / 10;
      return t('change.size.mb', { n: new Intl.NumberFormat(dateLocale(language)).format(mb) });
    },
  };
}
