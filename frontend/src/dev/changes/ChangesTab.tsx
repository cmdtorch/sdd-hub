import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { changePath } from '../../app/paths';
import { SignInRedirect } from '../auth/RequireSession';
import { useCurrentProject } from '../projects/ProjectLayout';
import { updatedText } from '../projects/formatUpdated';
import { useChanges, type ChangeRow, type ChangeTab } from './api';
import { BranchIcon, ChangeStatusBadge, ChangesSkeleton, Segmented } from './shared';

function Updated({ value }: { value: string | null }) {
  const { t, i18n } = useTranslation();
  if (!value) return <>—</>;
  const text = updatedText(value, i18n.resolvedLanguage ?? i18n.language);
  if (text.kind === 'today') return <>{t('projects.updatedToday', { time: text.time })}</>;
  if (text.kind === 'yesterday') return <>{t('projects.updatedYesterday')}</>;
  return <>{text.date}</>;
}

function LinksText({ links }: { links: ChangeRow['links'] }) {
  const { t } = useTranslation();
  const parts = [];
  if (links.open) parts.push(t('changes.linksOpen', { count: links.open }));
  if (links.closed) parts.push(t('changes.linksClosed', { count: links.closed }));
  return <>{parts.length ? parts.join(', ') : t('changes.linksNone')}</>;
}

/** `dev-project`, the "Changes" tab: the status tabs and the table of changes, newest upload first. */
export function ChangesTab() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const project = useCurrentProject();
  const [tab, setTab] = useState<ChangeTab>('active');
  const { data, error, isPending } = useChanges(project.slug, tab);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;
  if (isPending) return <ChangesSkeleton />;
  if (error || !data) {
    return (
      <p role="alert" className="notice notice--error">
        {t('changes.loadFailed')}
      </p>
    );
  }

  const tabs: ChangeTab[] = ['active', 'archived', 'all'];
  return (
    <div className="changes-tab">
      <div className="changes-tab__bar">
        <Segmented
          label={t('changes.tabsLabel')}
          value={tab}
          onChange={setTab}
          items={tabs.map((value) => ({ value, label: t(`changes.tabs.${value}`), count: data.tabs[value] }))}
        />
        <p className="muted changes-tab__note">{t('changes.kitNote')}</p>
      </div>

      {data.changes.length === 0 ? (
        <p className="muted">{t('changes.empty')}</p>
      ) : (
        <div className="table-card">
          <table className="table changes-table" aria-label={t('changes.label')}>
            <thead>
              <tr>
                <th scope="col">{t('changes.columns.change')}</th>
                <th scope="col">{t('changes.columns.branch')}</th>
                <th scope="col">{t('changes.columns.status')}</th>
                <th scope="col" className="table__num">
                  {t('changes.columns.unanswered')}
                </th>
                <th scope="col">{t('changes.columns.links')}</th>
                <th scope="col" className="table__num">
                  {t('changes.columns.updated')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.changes.map((change) => {
                const to = changePath(project.slug, change.name);
                return (
                  <tr key={change.id} className="table__row--link" onClick={() => navigate(to)}>
                    <td>
                      <Link to={to} className="table__name" onClick={(event) => event.stopPropagation()}>
                        {change.name}
                      </Link>
                    </td>
                    <td>
                      {change.branch ? (
                        <span className="branch">
                          <BranchIcon />
                          <span className="mono">{change.branch}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <ChangeStatusBadge archived={change.archived} />
                    </td>
                    <td className="table__num">
                      {change.unanswered > 0 ? <span className="badge badge--warning">{change.unanswered}</span> : '—'}
                    </td>
                    <td>
                      <LinksText links={change.links} />
                    </td>
                    <td className="table__num muted">
                      <Updated value={change.lastUploadAt} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
