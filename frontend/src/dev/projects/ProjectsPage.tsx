import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { paths, projectPath } from '../../app/paths';
import { SignInRedirect } from '../auth/RequireSession';
import { useProjects, type ProjectRow } from './api';
import { updatedText } from './formatUpdated';
import './projects.css';

function PlusIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function BranchIcon() {
  return (
    <svg className="icon icon--large" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm12-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 0a9 9 0 0 1-9 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Updated({ value }: { value: string | null }) {
  const { t, i18n } = useTranslation();
  if (!value) return <>—</>;
  const text = updatedText(value, i18n.resolvedLanguage ?? i18n.language);
  if (text.kind === 'today') return <>{t('projects.updatedToday', { time: text.time })}</>;
  if (text.kind === 'yesterday') return <>{t('projects.updatedYesterday')}</>;
  return <>{text.date}</>;
}

function matches(project: ProjectRow, search: string): boolean {
  const needle = search.trim().toLocaleLowerCase();
  return !needle || project.name.toLocaleLowerCase().includes(needle);
}

/** `dev-projects`: "My projects" with the search, the table and the empty state. */
export function ProjectsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, error, isPending } = useProjects();
  const [search, setSearch] = useState('');
  const projects = data?.projects;
  const shown = useMemo(() => (projects ?? []).filter((p) => matches(p, search)), [projects, search]);
  const empty = projects !== undefined && projects.length === 0;

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  return (
    <section className="page projects-page">
      <div className="page__head page__head--row">
        <div>
          <h1 className="page__title">{t('projects.title')}</h1>
          <p className="page__subtitle">{t('projects.subtitle')}</p>
        </div>
        {!empty && (
          <div className="page__actions">
            <label className="search">
              <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="m20 20-4.2-4.2M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="search__input"
                aria-label={t('projects.searchLabel')}
                placeholder={t('projects.search')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <Link to={paths.newProject} className="button button--primary">
              <PlusIcon />
              {t('projects.newProject')}
            </Link>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="notice notice--error">
          {t('projects.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}

      {empty && (
        <div className="empty-state">
          <span className="empty-state__icon">
            <BranchIcon />
          </span>
          <h2 className="empty-state__title">{t('projects.empty.title')}</h2>
          <p className="empty-state__text">{t('projects.empty.text')}</p>
          <Link to={paths.newProject} className="button button--primary">
            <PlusIcon />
            {t('projects.empty.create')}
          </Link>
        </div>
      )}

      {projects && !empty && (
        <>
          <div className="table-card">
            <table className="table" aria-label={t('projects.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('projects.columns.project')}</th>
                  <th scope="col" className="table__num">
                    {t('projects.columns.activeChanges')}
                  </th>
                  <th scope="col" className="table__num">
                    {t('projects.columns.unanswered')}
                  </th>
                  <th scope="col" className="table__num">
                    {t('projects.columns.updated')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((project) => (
                  <tr key={project.id} className="table__row--link" onClick={() => navigate(projectPath(project.slug))}>
                    <td>
                      <Link to={projectPath(project.slug)} className="table__name" onClick={(event) => event.stopPropagation()}>
                        {project.name}
                      </Link>
                      {project.archived && <span className="badge badge--muted">{t('projects.archived')}</span>}
                    </td>
                    <td className="table__num">{project.activeChanges}</td>
                    <td className="table__num">
                      {project.unanswered > 0 ? <span className="badge badge--warning">{project.unanswered}</span> : '—'}
                    </td>
                    <td className="table__num muted">
                      <Updated value={project.lastUploadAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">{t('projects.unansweredNote')}</p>
        </>
      )}
    </section>
  );
}
