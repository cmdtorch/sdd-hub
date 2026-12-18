import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { SignInRedirect } from '../../dev/auth/RequireSession';
import { dateLocale } from '../../i18n';
import { Chips } from '../users/shared';
import { TeamFilter } from '../links/TeamFilter';
import { useAudit, type AuditEvent } from './api';
import { eventText } from './eventText';
import '../../dev/projects/projects.css';
import '../users/admin.css';
import '../projects/adminPages.css';

/** "14 Dec, 15:02" in the interface language. */
function formatWhen(value: string, language: string): string {
  const date = new Date(value);
  const locale = dateLocale(language);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date).replace(/\.$/, '');
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  return `${day}, ${time}`;
}

/** Newest first, whatever order the answer has. */
function newestFirst(events: AuditEvent[]): AuditEvent[] {
  return [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** `admin-audit`: who changed what in access, projects and links, newest first, filtered by team. */
export function AuditPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [params, setParams] = useSearchParams();
  const teamId = params.get('team') ?? '';
  const { data, error, isPending } = useAudit(teamId);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;

  function actorName(event: AuditEvent): string {
    if (event.actor.kind === 'client') return t('admin.audit.actors.client');
    if (event.actor.kind === 'hub') return t('admin.audit.actors.hub');
    return event.actor.name ?? t('admin.audit.actors.unknown');
  }

  return (
    <section className="page">
      <div className="page__head">
        <h1 className="page__title">{t('admin.nav.audit')}</h1>
        <p className="page__subtitle">{t('admin.audit.subtitle')}</p>
      </div>

      <div className="admin-filters">
        <TeamFilter
          teams={data?.teams ?? []}
          value={teamId}
          onChange={(id) =>
            setParams((current) => {
              const next = new URLSearchParams(current);
              if (id) next.set('team', id);
              else next.delete('team');
              return next;
            })
          }
          label={t('admin.audit.team')}
          allLabel={t('admin.audit.allTeams')}
        />
      </div>

      {error && (
        <p role="alert" className="notice notice--error">
          {t('admin.common.loadFailed')}
        </p>
      )}
      {isPending && <p className="muted">{t('common.loading')}</p>}
      {data && data.events.length === 0 && <p className="muted">{t('admin.audit.empty')}</p>}

      {data && data.events.length > 0 && (
        <div className="table-card">
          <table className="table" aria-label={t('admin.nav.audit')}>
            <thead>
              <tr>
                <th scope="col">{t('admin.audit.columns.when')}</th>
                <th scope="col">{t('admin.audit.columns.actor')}</th>
                <th scope="col">{t('admin.audit.columns.event')}</th>
                <th scope="col">{t('admin.audit.columns.teams')}</th>
              </tr>
            </thead>
            <tbody>
              {newestFirst(data.events).map((event) => (
                <tr key={event.id}>
                  <td className="audit-when">
                    <time dateTime={event.at}>{formatWhen(event.at, language)}</time>
                  </td>
                  <td className="audit-actor">{actorName(event)}</td>
                  <td>{eventText(t, event)}</td>
                  <td>
                    {event.teams.length > 0 ? (
                      <Chips names={event.teams.map((team) => team.name)} />
                    ) : (
                      <span className="chip">{t('admin.audit.noTeams')}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
