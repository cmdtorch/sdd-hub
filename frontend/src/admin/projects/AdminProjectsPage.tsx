import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { adminProjectPath, paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { Chips, PlusIcon, useWhen } from '../users/shared';
import { useAdminProjects } from './api';
import { LockIcon } from './shared';
import '../../dev/projects/projects.css';
import '../users/admin.css';
import './adminPages.css';

/** `admin-projects`: every project of the Hub with its teams, "New project" and "Edit teams". */
export function AdminProjectsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const when = useWhen();
  const { data, error, isPending } = useAdminProjects();

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  return (
    <section className="page">
      <div className="page__head page__head--row">
        <div>
          <h1 className="page__title">{t('admin.nav.projects')}</h1>
          <p className="page__subtitle">{t('admin.projectsPage.subtitle')}</p>
        </div>
        <Link to={paths.newProject} className="button button--primary">
          <PlusIcon />
          {t('admin.projectsPage.newProject')}
        </Link>
      </div>

      {error && (
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}
      {data && data.length === 0 && <p className="muted">{t('admin.projectsPage.empty')}</p>}

      {data && data.length > 0 && (
        <div className="table-card">
          <table className="table" aria-label={t('admin.nav.projects')}>
            <thead>
              <tr>
                <th scope="col">{t('admin.projectsPage.columns.project')}</th>
                <th scope="col">{t('admin.projectsPage.columns.teams')}</th>
                <th scope="col" className="table__num">
                  {t('admin.projectsPage.columns.changes')}
                </th>
                <th scope="col" className="table__num">
                  {t('admin.projectsPage.columns.openLinks')}
                </th>
                <th scope="col" className="table__num">
                  {t('admin.projectsPage.columns.lastUpload')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((project) => (
                <tr
                  key={project.id}
                  className="table__row--link"
                  onClick={() => navigate(adminProjectPath(project.slug))}
                >
                  <td>
                    <Link
                      to={adminProjectPath(project.slug)}
                      className="table__name"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {project.name}
                    </Link>
                    {project.archived && <span className="badge badge--muted">{t('projects.archived')}</span>}
                  </td>
                  <td>
                    <div className="admin-cell-row">
                      {project.teams.length > 0 ? (
                        <Chips names={project.teams.map((team) => team.name)} />
                      ) : (
                        <span className="chip chip--warning admin-lock-chip">
                          <LockIcon />
                          {t('admin.projectsPage.adminsOnly')}
                        </span>
                      )}
                      <Link
                        to={adminProjectPath(project.slug, { editTeams: true })}
                        className="link"
                        aria-label={t('admin.projectsPage.editTeamsOf', { name: project.name })}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {t('admin.projectsPage.editTeams')}
                      </Link>
                    </div>
                  </td>
                  <td className="table__num">{project.activeChanges}</td>
                  <td className="table__num">{project.openLinks}</td>
                  <td className="table__num cell--muted">
                    {when(project.lastUploadAt) ?? t('admin.projectsPage.never')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.length > 0 && <p className="admin-footnote">{t('admin.projectsPage.footnote')}</p>}
    </section>
  );
}
