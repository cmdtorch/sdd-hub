import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { NotFoundError, UnauthorizedError } from '../../api/client';
import { newLinkPath, projectPath } from '../../app/paths';
import { SignInRedirect } from '../auth/RequireSession';
import { ConfirmDialog } from '../projects/ConfirmDialog';
import '../projects/projects.css';
import {
  changeFileUrl,
  changeKey,
  changesApi,
  changesKey,
  useChange,
  type ChangePageData,
  type FileView,
  type LinkView,
  type QuestionFilter,
} from './api';
import { FilesPanel, FileViewerDialog } from './FilesPanel';
import { useFormats } from './format';
import { LinksPanel } from './LinksPanel';
import { QuestionCard } from './QuestionCard';
import { BranchIcon, ChangeStatusBadge, Segmented, TrailBreadcrumbs } from './shared';

function StaleUpload({ days }: { days: number }) {
  const { t } = useTranslation();
  const formats = useFormats();
  const titleId = useId();
  return (
    <div className="banner banner--warning" role="status" aria-labelledby={titleId}>
      <svg className="icon banner__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <div>
        <p id={titleId} className="banner__title">
          {t('change.lastUpload', { ago: formats.daysAgo(days) })}
        </p>
        <p className="banner__text">{t('change.stale.text')}</p>
      </div>
    </div>
  );
}

function AllAnswered({ total, onClose }: { total: number; onClose: () => Promise<void> }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <section className="state-card" aria-labelledby={titleId}>
      <span className="state-card__icon state-card__icon--done" aria-hidden="true">
        ✓
      </span>
      <h2 id={titleId} className="state-card__title">
        {t('change.allAnswered.title', { count: total })}
      </h2>
      <p className="state-card__text">{t('change.allAnswered.text')}</p>
      {failed && (
        <p role="alert" className="notice notice--error">
          {t('change.links.closeFailed')}
        </p>
      )}
      <button type="button" className="button button--small" onClick={() => setConfirming(true)}>
        {t('change.allAnswered.close')}
      </button>
      {confirming && (
        <ConfirmDialog
          title={t('change.allAnswered.confirmTitle')}
          text={t('change.allAnswered.confirmText')}
          confirmLabel={t('change.allAnswered.close')}
          danger
          busy={busy}
          onConfirm={confirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

function NoQuestions() {
  const { t } = useTranslation();
  return (
    <div className="state-card">
      <span className="state-card__icon" aria-hidden="true">
        <svg className="icon" viewBox="0 0 24 24" focusable="false">
          <path d="M5 5h14v10H9l-4 4V5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </span>
      <h2 className="state-card__title">{t('change.noQuestions.title')}</h2>
      <p className="state-card__text">{t('change.noQuestions.text')}</p>
    </div>
  );
}

function Summary({ counters }: { counters: ChangePageData['counters'] }) {
  const { t } = useTranslation();
  const items: Array<[keyof ChangePageData['counters'], string]> = [
    ['total', ''],
    ['answered', ''],
    ['unanswered', 'counter__value--warning'],
    ['awaitingClient', ''],
  ];
  return (
    <ul className="counters" aria-label={t('change.summaryLabel')}>
      {items.map(([key, extra]) => (
        <li key={key} className="counter">
          <span className="counter__label">{t(`change.counters.${key}`)}</span>
          <span className={`counter__value ${counters[key] > 0 ? extra : ''}`}>{counters[key]}</span>
        </li>
      ))}
    </ul>
  );
}

/** `dev-change`: summary, question cards with the filter, the links panel and the files, with the change states. */
export function ChangePage() {
  const { t } = useTranslation();
  const formats = useFormats();
  const queryClient = useQueryClient();
  const { slug = '', change: name = '' } = useParams();
  const [filter, setFilter] = useState<QuestionFilter>('all');
  const [viewing, setViewing] = useState<FileView | null>(null);
  const { data, error, isPending } = useChange(slug, name, filter);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;
  if (error instanceof NotFoundError) {
    return (
      <section className="page page--grey">
        <h1 className="page__title">{t('change.notFound')}</h1>
      </section>
    );
  }
  if (error && !data) {
    return (
      <section className="page page--grey">
        <p role="alert" className="notice notice--error">
          {t('change.loadFailed')}
        </p>
      </section>
    );
  }
  if (isPending || !data) {
    return (
      <section className="page page--grey" aria-busy="true">
        <p className="muted">{t('common.loading')}</p>
      </section>
    );
  }

  const { change, project, counters, filters, questions, states, links, files } = data;
  const newLinkTo = change.canCreateLinks ? newLinkPath(project.slug, change.name) : null;

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: changeKey(slug, name) }),
      queryClient.invalidateQueries({ queryKey: changesKey(slug), exact: false }),
    ]);

  const closeLink = async (link: LinkView) => {
    try {
      await changesApi.closeLink(link.id);
    } finally {
      await refresh();
    }
  };

  const closeOpenLinks = async () => {
    try {
      for (const link of links.filter((l) => l.status === 'open')) await changesApi.closeLink(link.id);
    } finally {
      await refresh();
    }
  };

  const filterNames: QuestionFilter[] = ['all', 'unanswered', 'answered'];

  return (
    <section className="page page--grey change-page">
      <TrailBreadcrumbs trail={[{ label: project.name, to: projectPath(project.slug) }, { label: change.name }]} />
      <div className="change-page__head">
        <div>
          <h1 className="page__title change-page__title">
            {change.name}
            <ChangeStatusBadge archived={change.archived} />
          </h1>
          <p className="change-page__meta">
            {change.branch && (
              <span className="branch">
                <BranchIcon />
                <span className="mono">{change.branch}</span>
              </span>
            )}
            {change.lastUploadAt && <span>{t('change.lastUpload', { ago: formats.timeAgo(change.lastUploadAt) })}</span>}
          </p>
        </div>
        {newLinkTo && (
          <Link to={newLinkTo} className="button button--primary">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            {t('change.createLink')}
          </Link>
        )}
      </div>

      {states.staleUploadDays !== null && <StaleUpload days={states.staleUploadDays} />}

      <Summary counters={counters} />

      <div className="change-page__body">
        <div className="change-page__main">
          {states.allAnswered && <AllAnswered total={counters.total} onClose={closeOpenLinks} />}
          {states.noQuestions ? (
            <NoQuestions />
          ) : (
            <>
              <div className="change-page__questions-head">
                <h2 className="section-title">{t('change.questions.title')}</h2>
                <Segmented
                  label={t('change.questions.filterLabel')}
                  value={filter}
                  onChange={setFilter}
                  items={filterNames.map((value) => ({ value, label: t(`change.questions.${value}`), count: filters[value] }))}
                />
              </div>
              <p className="muted change-page__note">{t('change.questions.note')}</p>
              {questions.length === 0 ? (
                <p className="muted">{t('change.questions.none')}</p>
              ) : (
                <div className="question-list">
                  {questions.map((question) => (
                    <QuestionCard key={question.number} question={question} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <aside className="change-page__side">
          <LinksPanel links={links} newLinkTo={newLinkTo} onCloseLink={closeLink} />
          <FilesPanel files={files} onOpen={setViewing} />
        </aside>
      </div>

      {viewing && (
        <FileViewerDialog file={viewing} url={changeFileUrl(project.slug, change.name, viewing.path)} onClose={() => setViewing(null)} />
      )}
    </section>
  );
}
