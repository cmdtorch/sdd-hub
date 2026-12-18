import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { initials, useCurrentUser } from '../api/session';
import { LanguageSwitcher } from '../i18n';
import { paths } from './paths';

export interface AppHeaderProps {
  /** In the administration section: the "Administration" badge and the "My projects" link. */
  admin?: boolean;
  /** Receives the element where a developer page puts its breadcrumb, next to the logo. */
  trailRef?: (element: HTMLElement | null) => void;
}

/** The header of developer and admin pages: logo, section, user and the RU/EN/AZ switch. */
export function AppHeader({ admin = false, trailRef }: AppHeaderProps) {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  return (
    <header className="app-header">
      <div className="app-header__start">
        <Link to={paths.projects} className="app-header__brand" aria-label={t('header.home')}>
          <span className="app-header__logo" aria-hidden="true">
            H
          </span>
          <span className="app-header__name">Hub</span>
        </Link>
        {admin && <span className="app-header__badge">{t('header.administration')}</span>}
        {trailRef && <div ref={trailRef} className="app-header__trail" />}
      </div>
      <div className="app-header__end">
        {admin ? (
          <Link to={paths.projects} className="app-header__link">
            {t('header.myProjects')}
          </Link>
        ) : (
          user?.role === 'admin' && (
            <Link to={paths.adminUsers} className="app-header__link">
              {t('header.administration')}
            </Link>
          )
        )}
        <LanguageSwitcher />
        {user && (
          <span className="app-header__user">
            <span className="app-header__user-name">{user.name ?? user.email}</span>
            <span
              className={`app-header__avatar${user.role === 'admin' ? ' app-header__avatar--admin' : ''}`}
              aria-hidden="true"
            >
              {initials(user)}
            </span>
          </span>
        )}
      </div>
    </header>
  );
}
