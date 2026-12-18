import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { NotFoundError, UnauthorizedError } from '../../api/client';
import { paths } from '../../app/paths';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { ConfirmDialog } from '../../dev/projects/ConfirmDialog';
import { displayName, usersKey } from '../users/api';
import { Avatar, BackLink, PlusIcon, RoleBadge } from '../users/shared';
import { teamCandidatesKey, teamKey, teamsApi, teamsKey, useTeam, type Team, type TeamPerson } from './api';
import { NameDialog } from './NameDialog';
import '../../dev/projects/projects.css';
import '../users/admin.css';

const SEARCH_DELAY_MS = 200;

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function useTeamUpdate(id: string) {
  const queryClient = useQueryClient();
  return (answer: { team: Team }) => {
    queryClient.setQueryData(teamKey(id), answer.team);
    void queryClient.invalidateQueries({ queryKey: teamsKey, exact: true });
    void queryClient.invalidateQueries({ queryKey: usersKey });
    void queryClient.removeQueries({ queryKey: [...teamKey(id), 'candidates'] });
  };
}

function PencilIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AddMember({ team, onDone }: { team: Team; onDone: () => void }) {
  const { t } = useTranslation();
  const searchId = useId();
  const update = useTeamUpdate(team.id);
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim(), SEARCH_DELAY_MS);
  const candidates = useQuery({
    queryKey: teamCandidatesKey(team.id, query),
    queryFn: ({ signal }) => teamsApi.memberCandidates(team.id, query, signal).then((answer) => answer.users),
  });
  const add = useMutation({
    mutationFn: (userId: string) => teamsApi.addMember(team.id, userId),
    onSuccess: (answer) => {
      update(answer);
      onDone();
    },
  });

  return (
    <div className="card team-add">
      <label htmlFor={searchId} className="field__label">
        {t('admin.team.searchLabel')}
      </label>
      <input
        id={searchId}
        type="search"
        className="field__input"
        autoComplete="off"
        autoFocus
        placeholder={t('admin.team.searchPlaceholder')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {add.isError && (
        <p role="alert" className="notice notice--error">
          {t('admin.team.failed')}
        </p>
      )}
      {candidates.data && candidates.data.length === 0 && <p className="muted members__none">{t('admin.team.noCandidates')}</p>}
      {candidates.data && candidates.data.length > 0 && (
        <ul className="members__candidates">
          {candidates.data.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="members__candidate"
                aria-label={t('admin.team.addNamed', { name: displayName(person), email: person.email })}
                disabled={add.isPending}
                onClick={() => add.mutate(person.id)}
              >
                <span className="person">
                  <span className="person__name">{displayName(person)}</span>
                  {person.name && <span className="person__email">{person.email}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="button button--small" onClick={onDone}>
        {t('common.cancel')}
      </button>
    </div>
  );
}

function MemberRow({ team, member }: { team: Team; member: TeamPerson }) {
  const { t } = useTranslation();
  const update = useTeamUpdate(team.id);
  const remove = useMutation({ mutationFn: () => teamsApi.removeMember(team.id, member.id), onSuccess: update });
  const others = member.otherTeams ?? [];
  return (
    <li className="row-list__item">
      <span className="user-cell">
        <Avatar person={member} />
        <span className="person">
          <span className="person__name">{displayName(member)}</span>
          {member.name && <span className="person__email">{member.email}</span>}
        </span>
      </span>
      <span className="user-cell">
        {member.role === 'admin' && <RoleBadge role="admin" />}
        <span className="row-list__aside">
          {others.length > 0
            ? t('admin.team.alsoIn', { teams: others.map((other) => other.name).join(', ') })
            : t('admin.team.onlyHere')}
        </span>
        <button
          type="button"
          className="button button--small"
          aria-label={t('admin.team.removeNamed', { name: displayName(member) })}
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {t('admin.team.remove')}
        </button>
      </span>
      {remove.isError && (
        <p role="alert" className="notice notice--error">
          {t('admin.team.failed')}
        </p>
      )}
    </li>
  );
}

function MembersTab({ team }: { team: Team }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <div className="team-tab__head">
        <p className="muted">{t('admin.team.membersText')}</p>
        {!adding && (
          <button type="button" className="button button--primary" onClick={() => setAdding(true)}>
            <PlusIcon />
            {t('admin.team.addMember')}
          </button>
        )}
      </div>
      {adding && <AddMember team={team} onDone={() => setAdding(false)} />}
      {team.members.length === 0 ? (
        <p className="muted">{t('admin.team.noMembers')}</p>
      ) : (
        <div className="table-card">
          <ul className="row-list team-members" aria-label={t('admin.team.tabs.members')}>
            {team.members.map((member) => (
              <MemberRow key={member.id} team={team} member={member} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ProjectsTab({ team }: { team: Team }) {
  const { t } = useTranslation();
  if (team.projects.length === 0) return <p className="muted">{t('admin.team.noProjects')}</p>;
  return (
    <div className="table-card">
      <ul className="row-list team-members" aria-label={t('admin.team.tabs.projects')}>
        {team.projects.map((project) => (
          <li key={project.id} className="row-list__item">
            {project.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Tab = 'members' | 'projects';

/** `admin-team-detail`: name and counts, "Rename" and "Delete", the Members and Projects tabs. */
export function TeamPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tabsId = useId();
  const { teamId = '' } = useParams();
  const { data: team, error, isPending } = useTeam(teamId);
  const [tab, setTab] = useState<Tab>('members');
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const update = useTeamUpdate(teamId);

  const rename = useMutation({
    mutationFn: (name: string) => teamsApi.rename(teamId, name),
    onSuccess: (answer) => {
      update(answer);
      setRenaming(false);
    },
  });
  const remove = useMutation({
    mutationFn: () => teamsApi.remove(teamId),
    onSuccess: (answer) => {
      queryClient.setQueryData(teamsKey, answer);
      queryClient.removeQueries({ queryKey: teamKey(teamId) });
      void queryClient.invalidateQueries({ queryKey: usersKey });
      navigate(paths.adminTeams, { replace: true });
    },
  });

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  const back = <BackLink to={paths.adminTeams} label={t('admin.nav.teams')} />;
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
  if (isPending || !team) {
    return (
      <section className="page" aria-busy="true">
        {back}
        <p className="muted">{t('common.loading')}</p>
      </section>
    );
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'members', label: t('admin.team.tabs.members'), count: team.memberCount },
    { id: 'projects', label: t('admin.team.tabs.projects'), count: team.projectCount },
  ];

  return (
    <section className="page">
      {back}
      <div className="page__head page__head--row team-head">
        <div className="team-head__title">
          <h1 className="page__title">{team.name}</h1>
          <span className="muted">
            {t('admin.team.members', { count: team.memberCount })} · {t('admin.team.projects', { count: team.projectCount })}
          </span>
        </div>
        <div className="page__actions">
          <button
            type="button"
            className="button"
            onClick={() => {
              rename.reset();
              setRenaming(true);
            }}
          >
            <PencilIcon />
            {t('admin.team.rename')}
          </button>
          <button type="button" className="button button--danger" onClick={() => setDeleting(true)}>
            <TrashIcon />
            {t('admin.team.delete')}
          </button>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label={t('admin.team.tabs.label')}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${tabsId}-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`${tabsId}-${item.id}-panel`}
            className="tabs__tab team-tab"
            onClick={() => setTab(item.id)}
          >
            {item.label} <span className="muted">{item.count}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${tabsId}-${tab}-panel`} aria-labelledby={`${tabsId}-${tab}`}>
        {tab === 'members' ? <MembersTab team={team} /> : <ProjectsTab team={team} />}
      </div>

      {remove.isError && (
        <p role="alert" className="notice notice--error">
          {t('admin.team.failed')}
        </p>
      )}

      {renaming && (
        <NameDialog
          title={t('admin.team.renameTitle')}
          submitLabel={t('admin.team.save')}
          initial={team.name}
          busy={rename.isPending}
          error={rename.error}
          onSubmit={(name) => rename.mutate(name)}
          onCancel={() => setRenaming(false)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t('admin.team.deleteTitle', { name: team.name })}
          text={t('admin.team.deleteText')}
          confirmLabel={t('admin.team.deleteConfirm')}
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate()}
          onCancel={() => setDeleting(false)}
        />
      )}
    </section>
  );
}
