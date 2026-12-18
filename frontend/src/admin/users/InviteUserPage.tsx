import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, ConflictError, UnauthorizedError } from '../../api/client';
import type { Role } from '../../api/session';
import { paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { teamsKey, useTeams } from '../teams/api';
import { previewKey, usersApi, usersKey, useUsers } from './api';
import { BackLink } from './shared';
import type { InvitedState } from './UsersPage';
import '../../dev/projects/projects.css';
import './admin.css';

/** The address rule of the backend (backend/hub/users/schemas.py). */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_MAX = 320;
const NAME_MAX = 200;

type EmailError = 'invalid' | 'taken' | null;

function PreviewPanel({ teamIds }: { teamIds: string[] }) {
  const { t } = useTranslation();
  const titleId = useId();
  const preview = useQuery({
    queryKey: previewKey(teamIds),
    queryFn: ({ signal }) => usersApi.previewProjects(teamIds, signal).then((answer) => answer.projects),
    enabled: teamIds.length > 0,
  });
  const projects = teamIds.length === 0 ? [] : preview.data;

  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('admin.invite.preview')}
      </h2>
      {projects === undefined ? (
        <p className="muted">{t('common.loading')}</p>
      ) : projects.length === 0 ? (
        <p className="preview-empty">{t('admin.invite.previewNone')}</p>
      ) : (
        <ul className="preview-list">
          {projects.map((project) => (
            <li key={project.id}>{project.name}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** `admin-add-user`: email, optional name, role, teams and the projects preview; "Send invitation" creates the user. */
export function InviteUserPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const emailId = useId();
  const emailErrorId = useId();
  const nameId = useId();
  const roleId = useId();
  const teamsId = useId();
  const teamsHintId = useId();
  const users = useUsers();
  const teams = useTeams();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('developer');
  const [selected, setSelected] = useState<string[]>([]);
  const [emailError, setEmailError] = useState<EmailError>(null);
  const mayInviteAdmin = users.data?.canManageRoles === true;
  const allTeams = teams.data?.teams ?? [];
  const teamIds = allTeams.map((team) => team.id).filter((id) => selected.includes(id));

  const invite = useMutation({
    mutationFn: () =>
      usersApi.invite({
        email: email.trim(),
        name: name.trim() || undefined,
        role,
        teamIds,
        language: i18n.resolvedLanguage ?? i18n.language,
      }),
    onSuccess: (answer) => {
      void queryClient.invalidateQueries({ queryKey: usersKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: teamsKey });
      navigate(paths.adminUsers, { state: { invited: answer.email } satisfies InvitedState });
    },
    onError: (error) => {
      if (error instanceof ConflictError && error.field === 'email') setEmailError('taken');
      else if (error instanceof ApiError && error.field === 'email') setEmailError('invalid');
    },
  });

  if (invite.error instanceof UnauthorizedError || users.error instanceof UnauthorizedError) return <SignInRedirect />;

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value) || value.length > EMAIL_MAX) {
      setEmailError('invalid');
      return;
    }
    setEmailError(null);
    invite.mutate();
  }

  const otherError =
    invite.error && !(invite.error instanceof ApiError && invite.error.field === 'email')
      ? invite.error instanceof ApiError && invite.error.code === 'mail_failed'
        ? t('admin.invite.mailFailed')
        : t('admin.invite.failed')
      : null;

  return (
    <section className="page">
      <BackLink to={paths.adminUsers} label={t('admin.nav.users')} />
      <div className="page__head">
        <h1 className="page__title">{t('admin.invite.title')}</h1>
        <p className="page__subtitle">{t('admin.invite.subtitle')}</p>
      </div>

      <div className="admin-columns">
        <form className="card form" noValidate onSubmit={submit}>
          {otherError && (
            <p role="alert" className="notice notice--error">
              {otherError}
            </p>
          )}
          <div className="field">
            <label htmlFor={emailId} className="field__label">
              {t('admin.invite.email')}
            </label>
            <input
              id={emailId}
              type="email"
              className="field__input"
              autoComplete="off"
              value={email}
              maxLength={EMAIL_MAX}
              placeholder={t('admin.invite.emailPlaceholder')}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? emailErrorId : undefined}
              onChange={(event) => setEmail(event.target.value)}
            />
            {emailError && (
              <p id={emailErrorId} className="field__error">
                {emailError === 'taken' ? t('admin.invite.emailTaken') : t('admin.invite.emailInvalid')}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor={nameId} className="field__label">
              {t('admin.invite.name')} <span className="field__optional">{t('admin.invite.optional')}</span>
            </label>
            <input
              id={nameId}
              className="field__input"
              value={name}
              maxLength={NAME_MAX}
              placeholder={t('admin.invite.namePlaceholder')}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div role="radiogroup" aria-labelledby={roleId} className="radio-cards">
            <span id={roleId} className="field__label">
              {t('admin.invite.role')}
            </span>
            <label className="radio-card">
              <input type="radio" name="role" value="developer" checked={role === 'developer'} onChange={() => setRole('developer')} />
              <span>
                <span className="radio-card__title">{t('admin.common.roleDeveloper')}</span>
                <span className="radio-card__hint">{t('admin.invite.developerHint')}</span>
              </span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="role"
                value="admin"
                checked={role === 'admin'}
                disabled={!mayInviteAdmin}
                onChange={() => setRole('admin')}
              />
              <span>
                <span className="radio-card__title">{t('admin.common.roleAdmin')}</span>
                <span className="radio-card__hint">{t('admin.invite.adminHint')}</span>
              </span>
            </label>
            {users.data && !mayInviteAdmin && <p className="field__hint">{t('admin.invite.adminOnlyConfigured')}</p>}
          </div>

          <div className="field" role="group" aria-labelledby={teamsId} aria-describedby={teamsHintId}>
            <span id={teamsId} className="field__label">
              {t('admin.invite.teams')}
            </span>
            <div className="toggle-chips">
              {allTeams.map((team) => (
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
            <p id={teamsHintId} className="field__hint">
              {t('admin.invite.teamsHint')}
            </p>
          </div>

          <div className="form__actions">
            <button type="submit" className="button button--primary" disabled={invite.isPending}>
              {t('admin.invite.send')}
            </button>
            <Link to={paths.adminUsers} className="link">
              {t('common.cancel')}
            </Link>
          </div>
        </form>

        <div className="admin-columns__side">
          <PreviewPanel teamIds={teamIds} />
        </div>
      </div>
    </section>
  );
}
