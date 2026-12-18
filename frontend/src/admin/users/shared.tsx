import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { initials } from '../../api/session';
import { dateLocale } from '../../i18n';
import { updatedText } from '../../dev/projects/formatUpdated';
import './admin.css';

/** Round initials of a person: "AP". */
export function Avatar({ person, size = 'normal' }: { person: { name: string | null; email: string }; size?: 'normal' | 'large' }) {
  return (
    <span className={`avatar${size === 'large' ? ' avatar--large' : ''}`} aria-hidden="true">
      {initials(person)}
    </span>
  );
}

/** "‹ Users" above the page title: opens the list page. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="back-link">
      <svg className="back-link__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </Link>
  );
}

/** Grey name chips (teams of a user, projects of a team). */
export function Chips({ names, label }: { names: string[]; label?: string }) {
  return (
    <ul className="chips" aria-label={label}>
      {names.map((name, index) => (
        <li key={`${name}-${index}`} className="chip">
          {name}
        </li>
      ))}
    </ul>
  );
}

export function RoleBadge({ role }: { role: 'admin' | 'developer' }) {
  const { t } = useTranslation();
  return role === 'admin' ? (
    <span className="role-badge role-badge--admin">{t('admin.common.roleAdmin')}</span>
  ) : (
    <span className="role-badge">{t('admin.common.roleDeveloper')}</span>
  );
}

/** "today, 14:40", "yesterday" or "12 Dec" in the interface language; null when never. */
export function useWhen() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (value: string | null): string | null => {
    if (!value) return null;
    const text = updatedText(value, language);
    if (text.kind === 'today') return t('admin.common.today', { time: text.time });
    if (text.kind === 'yesterday') return t('admin.common.yesterday');
    return text.date;
  };
}

/** Joins names in the interface language, each quoted as the language writes names: "Billing and Mobile", "«Биллинг» и «Мобайл»". */
export function useNameList() {
  const { t, i18n } = useTranslation();
  const locale = dateLocale(i18n.resolvedLanguage ?? i18n.language);
  return (names: string[]): string => {
    const quoted = names.map((name) => t('admin.common.quote', { name }));
    return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(quoted);
  };
}

/** Plus icon of the "Add …" / "Create …" buttons. */
export function PlusIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The (!) / (i) icon of an admin notice. */
export function NoticeIcon({ kind }: { kind: 'warning' | 'info' }) {
  return (
    <svg className="admin-notice__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d={kind === 'warning' ? 'M12 7.5v5.5M12 16.5v.01' : 'M12 11v5.5M12 7.5v.01'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
