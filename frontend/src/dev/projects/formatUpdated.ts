import { dateLocale } from '../../i18n';

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export type UpdatedText =
  | { kind: 'today'; time: string }
  | { kind: 'yesterday' }
  | { kind: 'date'; date: string };

/** "today, 14:02", "yesterday" or "9 Dec" for the last upload of a project, in the language. */
export function updatedText(value: string, language: string, now: Date = new Date()): UpdatedText {
  const date = new Date(value);
  const locale = dateLocale(language);
  if (sameDay(date, now)) {
    return {
      kind: 'today',
      time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date),
    };
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return { kind: 'yesterday' };
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== now.getFullYear()) options.year = 'numeric';
  return { kind: 'date', date: new Intl.DateTimeFormat(locale, options).format(date).replace(/\.$/, '') };
}
