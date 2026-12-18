import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { NotFoundError, UnauthorizedError } from '../../api/client';
import { adminLinksPath, paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { teamsKey, useTeams } from '../teams/api';
import { displayName } from '../users/api';
import { Avatar, BackLink, Chips } from '../users/shared';
import { adminProjectKey, adminProjectsApi, adminProjectsKey, useAdminProject, type AdminProject, type Viewer } from './api';
import { useFormats } from '../../dev/changes/format';
import { LinkStatus, PencilIcon } from './shared';
import '../../dev/projects/projects.css';
import '../users/admin.css';
import './adminPages.css';

function TeamsEditor({ project, onDone }: { project: AdminProject; onDone: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const teams = useTeams();
  const all = teams.data?.teams ?? project.teams;
  const [selected, setSelected] = useState<string[]>(project.teams.map((team) => team.id));
  const save = useMutation({
    mutationFn: (ids: string[]) => adminProjectsApi.setTeams(project.slug, ids),
    onSuccess: (answer) => {
      queryClient.setQueryData(adminProjectKey(project.slug), answer.project);
      void queryClient.invalidateQueries({ queryKey: adminProjectsKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: teamsKey });
      onDone();
    },
  });

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  return (
    <div role="group" aria-label={t('admin.project.teams')}>
      <div className="toggle-chips">
        {all.map((team) => (
          <button
            key={team.id}
            type="button"
            className="toggle-chip"
            aria-pressed={selected.includes(team.id)}
            onClick={() => toggle(team.id)}
          >
            {team.name}
          </button>
        ))}
      </div>
      {save.isError && (
        <p role="alert" className="notice notice--error">
          {t('admin.project.teamsFailed')}
        </p>
      )}
      <div className="teams-editor__actions">
        <button
          type="button"
          className="button button--primary"
          disabled={save.isPending}
          onClick={() => save.mutate(all.map((team) => team.id).filter((id) => selected.includes(id)))}
        >
          {t('admin.project.save')}
        </button>
        <button type="button" className="button" disabled={save.isPending} onClick={onDone}>
          {t('admin.project.cancel')}
        </button>
      </div>
    </div>
  );
}

function TeamsCard({ project }: { project: AdminProject }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === 'teams';

  function setEditing(on: boolean) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (on) next.set('edit', 'teams');
        else next.delete('edit');
        return next;
      },
      { replace: true },
    );
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head-row">
        <h2 id={titleId} className="card__title">
          {t('admin.project.teams')}
        </h2>
        {!editing && (
          <button type="button" className="button" aria-label={t('admin.project.editTeams')} onClick={() => setEditing(true)}>
            <PencilIcon />
            {t('admin.project.edit')}
          </button>
        )}
      </div>
      {editing ? (
        <TeamsEditor project={project} onDone={() => setEditing(false)} />
      ) : project.teams.length > 0 ? (
        <Chips names={project.teams.map((team) => team.name)} />
      ) : (
        <p className="card__text">{t('admin.project.noTeams')}</p>
      )}
    </section>
  );
}

function useReason() {
  const { t } = useTranslation();
  return (reasons: Viewer['reasons']): string => {
    const parts: string[] = [];
    if (reasons.owner) parts.push(t('admin.project.owner'));
    if (reasons.member) parts.push(t('admin.project.member'));
    if (reasons.administrator) parts.push(t('admin.project.administrator'));
    if (reasons.teams.length > 0) {
      // "via Billing, Mobile"; an administrator sees it anyway, so their teams are listed plainly.
      const teams = reasons.teams.join(', ');
      parts.push(reasons.administrator ? teams : t('admin.project.via', { teams }));
    }
    return parts.join(', ');
  };
}

function WhoSeesCard({ project }: { project: AdminProject }) {
  const { t } = useTranslation();
  const reason = useReason();
  const title = t('admin.project.whoSees', { n: project.whoSees.length });
  return (
    <section className="card card--flush" aria-label={title}>
      <div className="card__head">
        <h2 className="card__title">{title}</h2>
        <p className="card__text">{t('admin.project.whoSeesHint')}</p>
      </div>
      <ul className="row-list" aria-label={title}>
        {project.whoSees.map((person) => (
          <li key={person.id} className="row-list__item">
            <span className="user-cell">
              <Avatar person={person} />
              <span>{displayName(person)}</span>
            </span>
            <span className="row-list__aside">{reason(person.reasons)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AboutCard({ project }: { project: AdminProject }) {
  const { t } = useTranslation();
  const titleId = useId();
  const formats = useFormats();
  // As the mockup: the creation day ("2 Dec") and how long ago the last upload was ("5 minutes ago").
  const created = formats.dayMonthShort(project.createdAt);
  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.project.about')}
      </h2>
      <dl className="facts">
        <dt>{t('admin.project.created')}</dt>
        <dd>
          {project.owner
            ? t('admin.project.createdValue', { date: created, owner: displayName(project.owner) })
            : created}
        </dd>
        <dt>{t('admin.project.lastUpload')}</dt>
        <dd>{project.lastUploadAt ? formats.timeAgo(project.lastUploadAt) : t('admin.project.never')}</dd>
        <dt>{t('admin.project.token')}</dt>
        <dd className="admin-mono">{project.token.masked}</dd>
        <dt>{t('admin.project.activeChanges')}</dt>
        <dd>{project.activeChanges}</dd>
      </dl>
    </section>
  );
}

function LinksCard({ project }: { project: AdminProject }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.project.links')}
      </h2>
      {project.links.length === 0 ? (
        <p className="muted">{t('admin.project.noLinks')}</p>
      ) : (
        <ul className="project-links">
          {project.links.map((link) => (
            <li key={link.id}>
              <span>{link.name}</span>
              <LinkStatus open={link.open} />
            </li>
          ))}
        </ul>
      )}
      <Link to={adminLinksPath({ project: project.slug })} className="link">
        {t('admin.project.allLinks')}
      </Link>
    </section>
  );
}

/** `admin-project-detail`: the project's teams with "Edit", who sees it and why, its facts and its client links. */
export function AdminProjectPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const { data: project, error, isPending } = useAdminProject(slug);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  const back = <BackLink to={paths.adminProjects} label={t('admin.nav.projects')} />;
  if (error instanceof NotFoundError) {
    return (
      <section className="page">
        {back}
        <h1 className="page__title">{t('admin.common.notFound')}</h1>
      </section>
    );
  }
  if (error) {
    return (
      <section className="page">
        {back}
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      </section>
    );
  }
  if (isPending || !project) {
    return (
      <section className="page" aria-busy="true">
        {back}
        <p className="muted">{t('common.loading')}</p>
      </section>
    );
  }

  return (
    <section className="page">
      {back}
      <div className="page__head">
        <h1 className="page__title">
          {project.name}
          {project.archived && <span className="badge badge--muted">{t('projects.archived')}</span>}
        </h1>
      </div>
      <div className="admin-columns">
        <div className="admin-columns__main">
          <TeamsCard project={project} />
          <WhoSeesCard project={project} />
        </div>
        <div className="admin-columns__side">
          <AboutCard project={project} />
          <LinksCard project={project} />
        </div>
      </div>
    </section>
  );
}
