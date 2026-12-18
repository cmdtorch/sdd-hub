import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { candidatesKey, displayName, projectKey, projectsApi, projectsKey, type Person, type Project } from './api';

const SEARCH_DELAY_MS = 200;

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function PersonLine({ person }: { person: Person }) {
  return (
    <span className="person">
      <span className="person__name">{displayName(person)}</span>
      {person.name && <span className="person__email">{person.email}</span>}
    </span>
  );
}

/** "Members" of the project settings: the owner and administrators add and remove Hub users; others only see the list. */
export function MembersSection({ project }: { project: Project }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const titleId = useId();
  const searchId = useId();
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim(), SEARCH_DELAY_MS);
  const manages = project.canManageMembers;

  const candidates = useQuery({
    queryKey: candidatesKey(project.slug, query),
    queryFn: ({ signal }) => projectsApi.memberCandidates(project.slug, query, signal).then((answer) => answer.users),
    enabled: manages && query.length > 0,
  });

  const changed = (answer: { project: Project }) => {
    queryClient.setQueryData(projectKey(project.slug), answer.project);
    void queryClient.invalidateQueries({ queryKey: projectsKey, exact: true });
    void queryClient.removeQueries({ queryKey: [...projectKey(project.slug), 'candidates'] });
  };

  const add = useMutation({
    mutationFn: (userId: string) => projectsApi.addMember(project.slug, userId),
    onSuccess: (answer) => {
      changed(answer);
      setSearch('');
    },
  });

  const remove = useMutation({
    mutationFn: (userId: string) => projectsApi.removeMember(project.slug, userId),
    onSuccess: changed,
  });

  const failed = add.isError || remove.isError;
  const searching = manages && query.length > 0 && query === search.trim();

  return (
    <section className="card settings-card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {t('members.title')}
      </h2>
      <p className="card__text">{t('members.text')}</p>

      {project.owner && (
        <p className="members__owner">
          <span className="members__owner-label">{t('members.owner')}</span>
          <PersonLine person={project.owner} />
        </p>
      )}

      {project.members.length === 0 ? (
        <p className="muted">{t('members.none')}</p>
      ) : (
        <ul className="members__list" aria-label={t('members.title')}>
          {project.members.map((member) => (
            <li key={member.id} className="members__item">
              <PersonLine person={member} />
              {manages && (
                <button
                  type="button"
                  className="button button--small"
                  aria-label={t('members.removeNamed', { name: displayName(member) })}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(member.id)}
                >
                  {t('members.remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {failed && (
        <p role="alert" className="notice notice--error">
          {t('members.failed')}
        </p>
      )}

      {manages && (
        <div className="members__add">
          <label htmlFor={searchId} className="field__label">
            {t('members.add')}
          </label>
          <input
            id={searchId}
            type="search"
            className="field__input"
            autoComplete="off"
            placeholder={t('members.searchPlaceholder')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {searching && candidates.data && candidates.data.length === 0 && (
            <p className="muted members__none">{t('members.noMatch')}</p>
          )}
          {searching && candidates.data && candidates.data.length > 0 && (
            <ul className="members__candidates">
              {candidates.data.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    className="members__candidate"
                    aria-label={t('members.addNamed', { name: displayName(person), email: person.email })}
                    disabled={add.isPending}
                    onClick={() => add.mutate(person.id)}
                  >
                    <PersonLine person={person} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
