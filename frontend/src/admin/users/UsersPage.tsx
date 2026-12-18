import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { adminUserPath, paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { displayName, useUsers, type UserRow } from './api';
import { Avatar, Chips, NoticeIcon, PlusIcon, RoleBadge, useWhen } from './shared';
import '../../dev/projects/projects.css';
import './admin.css';

/** What the invitation form leaves for the Users page after "Send invitation". */
export interface InvitedState {
  invited?: string;
}

function ProjectsCell({ row }: { row: UserRow }) {
  const { t } = useTranslation();
  if (row.projects.all) return <>{t('admin.users.allProjects', { n: row.projects.count })}</>;
  if (row.projects.count === 0) return <span className="cell--muted">{t('admin.users.noAccess')}</span>;
  return <>{row.projects.count}</>;
}

function TeamsCell({ row }: { row: UserRow }) {
  const { t } = useTranslation();
  if (row.teams.length > 0) return <Chips names={row.teams.map((team) => team.name)} />;
  if (row.role === 'admin') return <span className="cell--muted">—</span>;
  return <span className="chip chip--warning">{t('admin.users.noTeams')}</span>;
}

/** `admin-users`: every user with role, teams, projects seen and last sign-in; a warning for developers who see nothing. */
export function UsersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const when = useWhen();
  const { data, error, isPending } = useUsers();
  const invited = (location.state as InvitedState | null)?.invited;

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  return (
    <section className="page">
      <div className="page__head page__head--row">
        <div>
          <h1 className="page__title">{t('admin.nav.users')}</h1>
          <p className="page__subtitle">{t('admin.users.subtitle')}</p>
        </div>
        <Link to={paths.adminNewUser} className="button button--primary">
          <PlusIcon />
          {t('admin.users.add')}
        </Link>
      </div>

      {invited && (
        <div role="status" className="admin-notice admin-notice--success">
          <p>{t('admin.users.invited', { email: invited })}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}

      {data?.noProjectUsers.map((person) => (
        <div key={person.id} className="admin-notice admin-notice--warning">
          <NoticeIcon kind="warning" />
          <p>
            {t('admin.users.noTeamWarning', { name: displayName(person) })}{' '}
            <Link to={adminUserPath(person.id)} className="link">
              {t('admin.users.addToTeam')}
            </Link>
          </p>
        </div>
      ))}

      {data && (
        <div className="table-card">
          <table className="table" aria-label={t('admin.nav.users')}>
            <thead>
              <tr>
                <th scope="col">{t('admin.users.columns.user')}</th>
                <th scope="col">{t('admin.users.columns.role')}</th>
                <th scope="col">{t('admin.users.columns.teams')}</th>
                <th scope="col" className="table__num">
                  {t('admin.users.columns.projects')}
                </th>
                <th scope="col" className="table__num">
                  {t('admin.users.columns.lastSignIn')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((row) => (
                <tr key={row.id} className="table__row--link" onClick={() => navigate(adminUserPath(row.id))}>
                  <td>
                    <div className="user-cell">
                      <Avatar person={row} />
                      <div>
                        <Link to={adminUserPath(row.id)} className="table__name" onClick={(event) => event.stopPropagation()}>
                          {displayName(row)}
                        </Link>
                        {row.name && <span className="user-cell__email">{row.email}</span>}
                        {row.access === 'closed' && <span className="badge badge--muted">{t('admin.common.accessClosed')}</span>}
                      </div>
                    </div>
                  </td>
                  <td>
                    <RoleBadge role={row.role} />
                  </td>
                  <td>
                    <TeamsCell row={row} />
                  </td>
                  <td className="table__num">
                    <ProjectsCell row={row} />
                  </td>
                  <td className="table__num cell--muted">{when(row.lastSignInAt) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
