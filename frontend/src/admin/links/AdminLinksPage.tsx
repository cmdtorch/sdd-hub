import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { displayName } from '../users/api';
import { Chips } from '../users/shared';
import { LinkStatus, LockIcon } from '../projects/shared';
import { useAdminLinks, type LinksFilter } from './api';
import { TeamFilter } from './TeamFilter';
import '../../dev/projects/projects.css';
import '../users/admin.css';
import '../projects/adminPages.css';

/** The page address keeps the filters: `?team={id}&open=1&author={userId}&project={slug}`. */
function readFilter(params: URLSearchParams): LinksFilter {
  return {
    teamId: params.get('team') ?? undefined,
    open: params.get('open') === '1' || params.get('open') === 'true',
    authorId: params.get('author') ?? undefined,
    project: params.get('project') ?? undefined,
  };
}

function RemovableFilter({ text, onRemove }: { text: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <span className="filter-chip">
      <span>{text}</span>
      <button
        type="button"
        className="filter-chip__remove"
        aria-label={t('admin.links.removeFilter', { filter: text })}
        onClick={onRemove}
      >
        <span aria-hidden="true">×</span>
      </button>
    </span>
  );
}

/** `admin-links`: every client link of the Hub, filtered by team, "Only open", author and project. */
export function AdminLinksPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params);
  const { data, error, isPending } = useAdminLinks(filter);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  function update(key: 'team' | 'open' | 'author' | 'project', value: string | null) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }

  const author = filter.authorId && data?.filters.author ? data.filters.author : null;
  const project = filter.project && data?.filters.project ? data.filters.project : null;

  return (
    <section className="page">
      <div className="page__head">
        <h1 className="page__title">{t('admin.nav.links')}</h1>
        <p className="page__subtitle">{t('admin.links.subtitle')}</p>
      </div>

      <div className="admin-filters">
        <TeamFilter
          teams={data?.teams ?? []}
          value={filter.teamId ?? ''}
          onChange={(id) => update('team', id || null)}
          label={t('admin.links.team')}
          allLabel={t('admin.links.allTeams')}
        />
        <label className="admin-filters__check">
          <input type="checkbox" checked={filter.open} onChange={(event) => update('open', event.target.checked ? '1' : null)} />
          {t('admin.links.onlyOpen')}
        </label>
        {author && (
          <RemovableFilter text={t('admin.links.author', { name: displayName(author) })} onRemove={() => update('author', null)} />
        )}
        {project && (
          <RemovableFilter text={t('admin.links.project', { name: project.name })} onRemove={() => update('project', null)} />
        )}
      </div>

      {error && (
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}
      {data && data.links.length === 0 && <p className="muted">{t('admin.links.empty')}</p>}

      {data && data.links.length > 0 && (
        <div className="table-card">
          <table className="table" aria-label={t('admin.nav.links')}>
            <thead>
              <tr>
                <th scope="col">{t('admin.links.columns.link')}</th>
                <th scope="col">{t('admin.links.columns.projectChange')}</th>
                <th scope="col">{t('admin.links.columns.teams')}</th>
                <th scope="col">{t('admin.links.columns.author')}</th>
                <th scope="col">{t('admin.links.columns.status')}</th>
                <th scope="col" className="table__num">
                  {t('admin.links.columns.sent')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.links.map((link) => (
                <tr key={link.id}>
                  <td>
                    <strong>{link.name}</strong>
                  </td>
                  <td>
                    {link.project.name}
                    {link.projectArchived && <span className="badge badge--muted">{t('projects.archived')}</span>}
                    <span className="admin-sub admin-mono">{link.change}</span>
                  </td>
                  <td>
                    {link.teams.length > 0 ? (
                      <Chips names={link.teams.map((team) => team.name)} />
                    ) : (
                      <span className="admin-muted-small">{t('admin.links.adminsOnly')}</span>
                    )}
                  </td>
                  <td>
                    {link.author ? displayName(link.author) : t('admin.links.noAuthor')}
                    {link.author?.noAccess && (
                      <span className="admin-sub admin-author__mark">
                        <span className="chip chip--warning admin-lock-chip">
                          <LockIcon />
                          {t('admin.links.noAccess')}
                        </span>
                      </span>
                    )}
                  </td>
                  <td>
                    <LinkStatus open={link.open} />
                  </td>
                  <td className="table__num">{t('admin.links.sent', { sent: link.sent, total: link.questions })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
