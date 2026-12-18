import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { NotFoundError, UnauthorizedError } from '../../api/client';
import { projectPath, projectSettingsPath } from '../../app/paths';
import { SignInRedirect } from '../auth/RequireSession';
import { ChangesSkeleton } from '../changes/shared';
import { useProject, type Project } from './api';
import { Breadcrumbs } from './Breadcrumbs';
import './projects.css';

/** The project of a `/p/{slug}` page, given by `ProjectLayout`. */
export function useCurrentProject(): Project {
  return useOutletContext<{ project: Project }>().project;
}

/** A project page: the breadcrumb "Hub / Projects / <project>", the name and the "Changes" / "Settings" tabs. */
export function ProjectLayout() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const { data: project, error, isPending } = useProject(slug);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;
  if (error instanceof NotFoundError) {
    return (
      <section className="page">
        <h1 className="page__title">{t('projectPage.notFound')}</h1>
      </section>
    );
  }
  if (error) {
    return (
      <section className="page">
        <p role="alert" className="notice notice--error">
          {t('projectPage.loadFailed')}
        </p>
      </section>
    );
  }
  if (isPending || !project) {
    return (
      <section className="page">
        <ChangesSkeleton head />
      </section>
    );
  }

  return (
    <section className="page project-page">
      <Breadcrumbs current={project.name} />
      <div className="page__head project-page__head">
        <h1 className="page__title">
          {project.name}
          {project.archived && <span className="badge badge--muted project-page__badge">{t('projects.archived')}</span>}
        </h1>
      </div>
      <nav className="tabs" aria-label={t('projectPage.tabsLabel')}>
        <NavLink to={projectPath(project.slug)} end className="tabs__tab">
          {t('projectPage.tabs.changes')}
        </NavLink>
        <NavLink to={projectSettingsPath(project.slug)} className="tabs__tab">
          {t('projectPage.tabs.settings')}
        </NavLink>
      </nav>
      <Outlet context={{ project }} />
    </section>
  );
}
