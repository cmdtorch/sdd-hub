import type { TFunction } from 'i18next';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormatDate } from '../i18n';
import type { ClientPage } from './api';
import { ClientHeader } from './ClientHeader';
import { answerText } from './format';
import { AlertIcon, LockIcon, RefreshIcon } from './icons';

/*
 * The states of the client link page (U8): loading, load error with "Try again", and "Answers closed"
 * with why the link closed and "View my answers". "Page not found" stays plain (out of scope of U8).
 */

export function ClientLoadingState() {
  const { t } = useTranslation();
  return (
    <main className="client-page">
      <ClientHeader />
      <div className="client-skeleton" aria-hidden="true">
        <span className="client-skeleton__bar client-skeleton__bar--eyebrow" />
        <span className="client-skeleton__bar client-skeleton__bar--title" />
        <span className="client-skeleton__author">
          <span className="client-skeleton__avatar" />
          <span className="client-skeleton__lines">
            <span className="client-skeleton__bar client-skeleton__bar--line" />
            <span className="client-skeleton__bar client-skeleton__bar--short" />
          </span>
        </span>
        <span className="client-skeleton__block client-skeleton__block--large" />
        <span className="client-skeleton__block" />
        <span className="client-skeleton__block" />
        <span className="client-skeleton__block" />
      </div>
      <p className="client-state__text client-skeleton__text" role="status">
        {t('client.states.loading')}
      </p>
    </main>
  );
}

export function ClientLoadErrorState({ onRetry, retrying }: { onRetry: () => void; retrying?: boolean }) {
  const { t } = useTranslation();
  return (
    <main className="client-page">
      <ClientHeader />
      <section className="client-state">
        <span className="client-state__icon client-state__icon--error">
          <AlertIcon />
        </span>
        <h1 className="client-state__title">{t('client.states.loadError')}</h1>
        <p className="client-state__text">{t('client.states.loadErrorText')}</p>
        <button type="button" className="client-button client-button--primary" onClick={onRetry} disabled={retrying}>
          <RefreshIcon />
          {t('client.states.retry')}
        </button>
      </section>
    </main>
  );
}

type Link = ClientPage['link'];

/** Why the link closed: closed by <name>, expired, change archived, project archived, or coding started. */
function reasonTexts(link: Link, date: string, t: TFunction): { reason: string; line: string | null } {
  const name = link.name;
  const line = t('client.closed.linkLine', { link: name, date });
  switch (link.closeReason) {
    case 'expired':
      return { reason: t('client.closed.expired', { link: name, date }), line: null };
    case 'coding':
      return { reason: t('client.closed.coding'), line };
    case 'archived':
      return { reason: t('client.closed.archived'), line };
    case 'project archived':
      return { reason: t('client.closed.projectArchived'), line };
    default:
      return {
        reason: link.closedBy
          ? t('client.closed.manual', { name: link.closedBy.name, link: name, date })
          : t('client.closed.manualNoName', { link: name, date }),
        line: null,
      };
  }
}

/** The sent answers, read-only: nothing in the list can change them. */
function SentAnswers({ page }: { page: ClientPage }) {
  const { t } = useTranslation();
  const titleId = useId();
  const sent = page.questions.filter((q) => q.sent);
  return (
    <section className="client-section">
      <h2 className="client-section__title" id={titleId}>
        {t('client.closed.answers')}
      </h2>
      <ul className="client-list" aria-labelledby={titleId}>
        {sent.map((question) => (
          <li key={question.number} className="client-item client-sent-answer">
            <span className="client-item__body">
              <span className="client-item__meta">{t('client.review.question', { n: question.position })}</span>
              <span className="client-item__title">{question.text}</span>
              <span className="client-sent-answer__value">{answerText(question, question.sent!)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Answers closed": the link name, the date and why it closed, the answers sent, and "View my answers". */
export function ClientClosedState({ page }: { page: ClientPage; token: string }) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const [showAnswers, setShowAnswers] = useState(false);
  const { link, progress } = page;
  const closedOn = link.closedAt ?? link.expiresAt ?? link.createdAt;
  const { reason, line } = reasonTexts(link, formatDate(closedOn), t);

  return (
    <main className="client-page">
      <ClientHeader />
      <section className="client-state client-state--closed">
        <span className="client-state__icon">
          <LockIcon />
        </span>
        <h1 className="client-state__title">{t('client.states.closed')}</h1>
        {line && <p className="client-state__text client-state__line">{line}</p>}
        <p className="client-state__text">{reason}</p>
        {progress.sent > 0 && <p className="client-state__text client-closed__kept">{t('client.closed.kept')}</p>}
        <div className="client-card client-closed__sent">
          <strong>{t('client.closed.sent', { sent: progress.sent, total: progress.total })}</strong>
          {progress.sent > 0 && (
            <p className="client-closed__note">
              {link.author ? t('client.closed.sentNote', { name: link.author.name }) : t('client.closed.sentNoteNoName')}
            </p>
          )}
        </div>
        {progress.sent > 0 && !showAnswers && (
          <button type="button" className="client-button client-button--block" onClick={() => setShowAnswers(true)}>
            {t('client.closed.viewAnswers')}
          </button>
        )}
      </section>
      {showAnswers && <SentAnswers page={page} />}
    </main>
  );
}

export function ClientNotFoundState() {
  const { t } = useTranslation();
  return (
    <main className="client-page">
      <h1 className="client-state__title">{t('client.states.notFound')}</h1>
    </main>
  );
}
