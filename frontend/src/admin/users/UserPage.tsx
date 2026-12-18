import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { NotFoundError, UnauthorizedError } from '../../api/client';
import type { Role } from '../../api/session';
import { adminLinksPath, paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { ConfirmDialog } from '../../dev/projects/ConfirmDialog';
import { formatDayMonth } from '../../i18n';
import { teamsKey, useTeams } from '../teams/api';
import { displayName, userKey, usersApi, usersKey, useUser, type UserDetail, type Via } from './api';
import { Avatar, BackLink, useNameList, useWhen } from './shared';
import '../../dev/projects/projects.css';
import './admin.css';

function useUserUpdate() {
  const queryClient = useQueryClient();
  return (user: UserDetail) => {
    queryClient.setQueryData(userKey(user.id), user);
    void queryClient.invalidateQueries({ queryKey: usersKey, exact: true });
    void queryClient.invalidateQueries({ queryKey: teamsKey });
  };
}

function RoleCard({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const titleId = useId();
  const update = useUserUpdate();
  const readOnly = !user.can.changeRole;
  const change = useMutation({ mutationFn: (role: Role) => usersApi.setRole(user.id, role), onSuccess: update });
  const options: { role: Role; label: string }[] = [
    { role: 'developer', label: t('admin.common.roleDeveloper') },
    { role: 'admin', label: t('admin.common.roleAdmin') },
  ];

  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.user.role')}
      </h2>
      <div
        role="radiogroup"
        aria-labelledby={titleId}
        className={`segmented${readOnly ? ' segmented--readonly' : ''}`}
        aria-readonly={readOnly || undefined}
      >
        {options.map((option) => (
          <label key={option.role} className="segmented__option">
            <input
              type="radio"
              name={`role-${user.id}`}
              value={option.role}
              checked={user.role === option.role}
              disabled={readOnly || change.isPending}
              onChange={() => change.mutate(option.role)}
            />
            <span className="segmented__label">{option.label}</span>
          </label>
        ))}
      </div>
      {readOnly && <p className="field__hint">{t('admin.user.roleReadOnly')}</p>}
      {change.isError && (
        <p role="alert" className="notice notice--error">
          {t('admin.user.roleFailed')}
        </p>
      )}
    </section>
  );
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

function TeamsCard({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const titleId = useId();
  const update = useUserUpdate();
  const teams = useTeams();
  const saved = user.teams.map((team) => team.id);
  const [selected, setSelected] = useState<string[]>(saved);
  const all = teams.data?.teams ?? user.teams;
  const save = useMutation({
    mutationFn: (ids: string[]) => usersApi.setTeams(user.id, ids),
    onSuccess: (answer) => {
      update(answer);
      setSelected(answer.teams.map((team) => team.id));
    },
  });

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  const ordered = all.map((team) => team.id).filter((id) => selected.includes(id));

  return (
    <section className="card" role="group" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.user.teams')}
      </h2>
      <p className="card__text">{t('admin.user.teamsHint')}</p>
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
          {t('admin.user.teamsFailed')}
        </p>
      )}
      <button
        type="button"
        className="button button--primary"
        disabled={sameSet(selected, saved) || save.isPending}
        onClick={() => save.mutate(ordered)}
      >
        {t('admin.user.save')}
      </button>
    </section>
  );
}

function useViaText() {
  const { t } = useTranslation();
  const names = useNameList();
  return (via: Via, admin: boolean): string => {
    if (via.teams.length > 0) return t('admin.user.via', { teams: names(via.teams) });
    if (via.owner) return t('admin.user.viaOwner');
    if (via.member) return t('admin.user.viaMember');
    return admin ? t('admin.user.viaAdmin') : '';
  };
}

function ProjectsCard({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const viaText = useViaText();
  const items = user.projects.items;
  const title = t('admin.user.projects', { n: items.length });
  return (
    <section className="card card--flush" aria-label={title}>
      <div className="card__head">
        <h2 className="card__title">{title}</h2>
        <p className="card__text">{user.projects.all ? t('admin.user.projectsAdmin') : t('admin.user.projectsHint')}</p>
      </div>
      {items.length === 0 ? (
        <p className="muted row-list__item">{t('admin.user.noProjects')}</p>
      ) : (
        <ul className="row-list" aria-label={title}>
          {items.map((project) => (
            <li key={project.id} className="row-list__item">
              <span>
                {project.name}
                {project.archived && <span className="badge badge--muted">{t('projects.archived')}</span>}
              </span>
              <span className="row-list__aside">{viaText(project.via, user.projects.all)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LinksCard({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.user.links')}
      </h2>
      {user.links.length === 0 ? (
        <p className="muted">{t('admin.user.noLinks')}</p>
      ) : (
        <ul className="row-list">
          {user.links.map((link) => (
            <li key={link.id} className="link-card">
              <div className="link-card__head">
                <span>{link.name}</span>
                <span className={`status ${link.open ? 'status--open' : 'status--closed'}`}>
                  {link.open ? t('admin.user.linkOpen') : t('admin.user.linkClosed')}
                </span>
              </div>
              <p className="link-card__meta">
                {t('admin.user.linkSent', { project: link.project.name, sent: link.sent, questions: link.questions })}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="card__text">{t('admin.user.linksNote')}</p>
      <Link to={adminLinksPath({ author: user.id })} className="link">
        {t('admin.user.allLinks')}
      </Link>
    </section>
  );
}

function CloseAccessCard({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const titleId = useId();
  const update = useUserUpdate();
  const [confirming, setConfirming] = useState(false);
  const close = useMutation({
    mutationFn: () => usersApi.closeAccess(user.id),
    onSuccess: (answer) => {
      update(answer);
      setConfirming(false);
    },
  });
  const closed = user.access === 'closed';

  if (!closed && !user.can.closeAccess) return null;

  return (
    <section className="card settings-card--danger" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.user.close.title')}
      </h2>
      {closed ? (
        <p className="card__text">{t('admin.user.close.closed')}</p>
      ) : (
        <>
          <p className="card__text">{t('admin.user.close.text')}</p>
          {close.isError && (
            <p role="alert" className="notice notice--error">
              {t('admin.user.close.failed')}
            </p>
          )}
          <button type="button" className="button button--danger" onClick={() => setConfirming(true)}>
            {t('admin.user.close.button')}
          </button>
        </>
      )}
      {confirming && (
        <ConfirmDialog
          title={t('admin.user.close.confirmTitle', { name: displayName(user) })}
          text={t('admin.user.close.confirmText')}
          confirmLabel={t('admin.user.close.confirm')}
          danger
          busy={close.isPending}
          onConfirm={() => close.mutate()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

/** `admin-user-detail`: role switch (read-only for other administrators), team chips, projects with reasons, links, closing access. */
export function UserPage() {
  const { t, i18n } = useTranslation();
  const { userId = '' } = useParams();
  const when = useWhen();
  const { data: user, error, isPending } = useUser(userId);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  const back = <BackLink to={paths.adminUsers} label={t('admin.nav.users')} />;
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
  if (isPending || !user) {
    return (
      <section className="page" aria-busy="true">
        {back}
        <p className="muted">{t('common.loading')}</p>
      </section>
    );
  }

  const date = formatDayMonth(user.createdAt, i18n.resolvedLanguage ?? i18n.language);
  const lastSignIn = when(user.lastSignInAt);

  return (
    <section className="page">
      {back}
      <div className="admin-head">
        <Avatar person={user} size="large" />
        <div className="admin-head__body">
          <h1 className="admin-head__title">{displayName(user)}</h1>
          <p className="admin-head__meta">
            {lastSignIn
              ? t('admin.user.meta', { email: user.email, date, lastSignIn })
              : t('admin.user.metaNever', { email: user.email, date })}
          </p>
        </div>
        <span className="badge badge--muted">
          {user.access === 'closed' ? t('admin.common.accessClosed') : <RoleBadgeText role={user.role} />}
        </span>
      </div>

      <div className="admin-columns">
        <div className="admin-columns__main">
          <RoleCard user={user} />
          <TeamsCard user={user} />
          <ProjectsCard user={user} />
        </div>
        <div className="admin-columns__side">
          <LinksCard user={user} />
          <CloseAccessCard user={user} />
        </div>
      </div>
    </section>
  );
}

function RoleBadgeText({ role }: { role: Role }) {
  const { t } = useTranslation();
  return <>{role === 'admin' ? t('admin.common.roleAdmin') : t('admin.common.roleDeveloper')}</>;
}

