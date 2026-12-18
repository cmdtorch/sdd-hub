import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { useCurrentUser } from '../api/session';
import { AppHeader } from './AppHeader';
import { paths } from './paths';
import './layout.css';

const items = [
  { to: paths.adminUsers, key: 'admin.nav.users', icon: 'user' },
  { to: paths.adminTeams, key: 'admin.nav.teams', icon: 'users' },
  { to: paths.adminProjects, key: 'admin.nav.projects', icon: 'folder' },
  { to: paths.adminLinks, key: 'admin.nav.links', icon: 'link' },
  { to: paths.adminAudit, key: 'admin.nav.audit', icon: 'history' },
] as const;

type IconName = (typeof items)[number]['icon'];

const iconPaths: Record<IconName, string> = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-9a3 3 0 1 0-1-5.8M17 14a5 5 0 0 1 4 6',
  folder: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2',
};

function NavIcon({ name }: { name: IconName }) {
  return (
    <svg className="admin-nav__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={iconPaths[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Administration pages: the header with "My projects" and the side menu. A developer gets "Page not found"
 * and no administration menu (the admin API answers them 404 as well). */
export function AdminLayout() {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  if (user && user.role !== 'admin') {
    return (
      <div className="app-shell">
        <AppHeader />
        <main className="app-main">
          <section className="page">
            <h1 className="page__title">{t('admin.common.notFound')}</h1>
          </section>
        </main>
      </div>
    );
  }
  return (
    <div className="app-shell">
      <AppHeader admin />
      <div className="admin-body">
        <nav className="admin-nav" aria-labelledby="admin-nav-title">
          <h2 id="admin-nav-title" className="admin-nav__title">
            {t('admin.nav.title')}
          </h2>
          <ul className="admin-nav__list">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className="admin-nav__link">
                  <NavIcon name={item.icon} />
                  <span>{t(item.key)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="app-main admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
