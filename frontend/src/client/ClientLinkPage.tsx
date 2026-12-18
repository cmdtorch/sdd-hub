import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { clientFilePath, clientQuestionPath, clientReviewPath } from '../app/paths';
import { useFormatDate } from '../i18n';
import type { ClientMaterial, ClientPage, ClientQuestion } from './api';
import { ClientHeader } from './ClientHeader';
import { kindText, sizeText } from './format';
import { useClientTo } from './preview';
import { ArrowIcon, CheckIcon, ChevronIcon, ClockIcon, FileIcon } from './icons';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join('');
}

function MaterialItem({ material, token }: { material: ClientMaterial; token: string }) {
  const { t } = useTranslation();
  const to = useClientTo();
  const kind = kindText(material.kind, t);
  const size = sizeText(material.size, t);
  return (
    <li>
      <Link className="client-item" to={to(clientFilePath(token, material.path))}>
        <span className="client-item__icon">
          <FileIcon />
        </span>
        <span className="client-item__body">
          <span className="client-item__title">{material.name}</span>
          <span className="client-item__meta">{size ? t('client.link.materialMeta', { kind, size }) : kind}</span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

function QuestionItem({ question, token }: { question: ClientQuestion; token: string }) {
  const { t } = useTranslation();
  const to = useClientTo();
  const done = question.state === 'sent' || question.state === 'answered';
  return (
    <li>
      <Link className="client-item client-question-item" to={to(clientQuestionPath(token, question.number))}>
        <span className={`client-question-item__mark client-question-item__mark--${question.state}`} aria-hidden="true">
          {done ? <CheckIcon /> : question.position}
        </span>
        <span className="client-item__body">
          <span className="client-item__title">{question.text}</span>
          <span className={`client-item__meta client-question-item__state client-question-item__state--${question.state}`}>
            {t(`client.state.${question.state}`)}
          </span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

/** The next step of the progress card: continue, answer the remaining, or review before the first send. */
function NextStep({ page, token }: { page: ClientPage; token: string }) {
  const { t } = useTranslation();
  const to = useClientTo();
  const { progress, link, questions } = page;
  if (link.sentOnce) {
    const remaining = progress.total - progress.sent;
    const next = questions.find((q) => q.sent === null);
    if (remaining <= 0 || !next) return null;
    return (
      <Link className="client-button client-button--primary client-button--block" to={to(clientQuestionPath(token, next.number))}>
        {t('client.link.remaining', { count: remaining })}
        <ArrowIcon />
      </Link>
    );
  }
  const next = questions.find((q) => q.number === progress.continueFrom);
  if (!next) {
    return (
      <Link className="client-button client-button--primary client-button--block" to={to(clientReviewPath(token))}>
        {t('client.link.review')}
        <ArrowIcon />
      </Link>
    );
  }
  return (
    <Link className="client-button client-button--primary client-button--block" to={to(clientQuestionPath(token, next.number))}>
      {t('client.link.continueFrom', { n: next.position })}
      <ArrowIcon />
    </Link>
  );
}

/** `client-link-page`: the link, its progress, "Materials" and "All questions" (U1 draft, U2 sent). */
export function ClientLinkPage({ page, token }: { page: ClientPage; token: string }) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const { project, link, progress, materials, questions } = page;
  const count = link.sentOnce ? progress.sent : progress.answered;
  const percent = progress.total ? Math.round((count / progress.total) * 100) : 0;
  const created = formatDate(link.createdAt);

  return (
    <main className="client-page">
      <ClientHeader />

      <p className="client-eyebrow">{t('client.link.eyebrow', { project: project.name })}</p>
      <h1 className="client-title">{link.name}</h1>

      <div className="client-author">
        {link.author && (
          <span className="client-author__avatar" aria-hidden="true">
            {initials(link.author.name)}
          </span>
        )}
        <span className="client-author__text">
          {link.author ? t('client.link.sentBy', { name: link.author.name, date: created }) : t('client.link.sentOn', { date: created })}
        </span>
      </div>

      <section className="client-card client-progress">
        <div className="client-progress__head">
          <h2 className="client-progress__title">
            {link.sentOnce
              ? t('client.link.sent', { sent: progress.sent, total: progress.total })
              : t('client.link.answered', { answered: progress.answered, total: progress.total })}
          </h2>
          <span className="client-progress__minutes">{t('client.link.minutes', { count: progress.minutes })}</span>
        </div>
        <div
          className="client-progress__bar"
          role="progressbar"
          aria-label={t('client.link.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={count}
        >
          <span className="client-progress__fill" style={{ width: `${percent}%` }} />
        </div>
        {link.sentOnce ? (
          <p className="client-progress__sent">
            <CheckIcon />
            <span>{t('client.link.sentNote')}</span>
          </p>
        ) : (
          <p className="client-progress__note">{t('client.link.draftNote')}</p>
        )}
        {link.expiresAt && (
          <p className="client-progress__until">
            <ClockIcon />
            <span>{t('client.link.openUntil', { date: formatDate(link.expiresAt) })}</span>
          </p>
        )}
        <NextStep page={page} token={token} />
      </section>

      {materials.length > 0 && (
        <section className="client-section">
          <h2 className="client-section__title" id="client-materials">
            {t('client.link.materials')}
          </h2>
          <ul className="client-list" aria-labelledby="client-materials">
            {materials.map((material) => (
              <MaterialItem key={material.path} material={material} token={token} />
            ))}
          </ul>
        </section>
      )}

      <section className="client-section">
        <h2 className="client-section__title" id="client-questions">
          {t('client.link.allQuestions')}
        </h2>
        <ul className="client-list" aria-labelledby="client-questions">
          {questions.map((question) => (
            <QuestionItem key={question.number} question={question} token={token} />
          ))}
        </ul>
      </section>
    </main>
  );
}
