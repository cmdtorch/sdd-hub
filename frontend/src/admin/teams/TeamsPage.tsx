import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { adminProjectPath, adminTeamPath } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { Avatar, Chips, NoticeIcon, PlusIcon, useNameList } from '../users/shared';
import { teamKey, teamsApi, teamsKey, useTeams, type ProjectRef } from './api';
import { NameDialog } from './NameDialog';
import '../../dev/projects/projects.css';
import '../users/admin.css';

const AVATARS_SHOWN = 4;

function UnsharedNotice({ projects }: { projects: ProjectRef[] }) {
  const { t } = useTranslation();
  const names = useNameList();
  if (projects.length === 0) return null;
  return (
    <div className="admin-notice">
      <NoticeIcon kind="info" />
      <p>
        {t('admin.teams.unshared', { count: projects.length, names: names(projects.map((p) => p.name)) })}{' '}
        {projects.length === 1 ? (
          <Link to={adminProjectPath(projects[0].slug)} className="link">
            {t('admin.teams.openAccess')}
          </Link>
        ) : (
          projects.map((project, index) => (
            <span key={project.id}>
              {index > 0 && ' · '}
              <Link
                to={adminProjectPath(project.slug)}
                className="link"
                aria-label={t('admin.teams.openAccessNamed', { name: project.name })}
              >
                {project.name}
              </Link>
            </span>
          ))
        )}
      </p>
    </div>
  );
}

/** `admin-teams`: every team with members and projects, "Create team", and the projects open to no team. */
export function TeamsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, error, isPending } = useTeams();
  const [creating, setCreating] = useState(false);
  const create = useMutation({
    mutationFn: (name: string) => teamsApi.create(name),
    onSuccess: (answer) => {
      queryClient.setQueryData(teamKey(answer.team.id), answer.team);
      void queryClient.invalidateQueries({ queryKey: teamsKey, exact: true });
      setCreating(false);
    },
  });

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  return (
    <section className="page">
      <div className="page__head page__head--row">
        <div>
          <h1 className="page__title">{t('admin.nav.teams')}</h1>
          <p className="page__subtitle">{t('admin.teams.subtitle')}</p>
        </div>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            create.reset();
            setCreating(true);
          }}
        >
          <PlusIcon />
          {t('admin.teams.create')}
        </button>
      </div>

      {error && (
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}

      {data && data.teams.length === 0 && <p className="muted">{t('admin.teams.empty')}</p>}

      {data && data.teams.length > 0 && (
        <div className="table-card">
          <table className="table" aria-label={t('admin.nav.teams')}>
            <thead>
              <tr>
                <th scope="col">{t('admin.teams.columns.team')}</th>
                <th scope="col">{t('admin.teams.columns.members')}</th>
                <th scope="col">{t('admin.teams.columns.projects')}</th>
              </tr>
            </thead>
            <tbody>
              {data.teams.map((team) => (
                <tr key={team.id} className="table__row--link" onClick={() => navigate(adminTeamPath(team.id))}>
                  <td>
                    <Link to={adminTeamPath(team.id)} className="table__name" onClick={(event) => event.stopPropagation()}>
                      {team.name}
                    </Link>
                  </td>
                  <td>
                    <div className="user-cell">
                      {team.members.length > 0 && (
                        <span className="avatar-stack">
                          {team.members.slice(0, AVATARS_SHOWN).map((member) => (
                            <Avatar key={member.id} person={member} />
                          ))}
                        </span>
                      )}
                      <span className="cell--muted">{t('admin.teams.people', { count: team.memberCount })}</span>
                    </div>
                  </td>
                  <td>
                    <div className="user-cell">
                      <strong>{team.projectCount}</strong>
                      <Chips names={team.projects.map((project) => project.name)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <div className="admin-teams__notice">
          <UnsharedNotice projects={data.projectsWithoutTeams} />
        </div>
      )}

      {creating && (
        <NameDialog
          title={t('admin.teams.dialogTitle')}
          submitLabel={t('admin.teams.createButton')}
          busy={create.isPending}
          error={create.error}
          onSubmit={(name) => create.mutate(name)}
          onCancel={() => setCreating(false)}
        />
      )}
    </section>
  );
}
