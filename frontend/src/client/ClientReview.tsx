import type { TFunction } from 'i18next';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ConflictError } from '../api/client';
import { clientLinkPath, clientQuestionPath } from '../app/paths';
import { useReloadPage, useSendAnswers, type ClientPage, type ClientQuestion } from './api';
import { answerText } from './format';
import { AlertIcon, BackIcon, CheckIcon, SendIcon } from './icons';
import { useClientPreview, useClientTo } from './preview';

/** "One question without an answer and one team answer awaiting your confirmation. You can send now…" */
function warningText(unanswered: number, awaiting: number, t: TFunction): string | null {
  const questions =
    unanswered === 1 ? t('client.review.warning.unansweredOne') : t('client.review.warning.unanswered', { count: unanswered });
  if (unanswered > 0 && awaiting > 0) {
    const team = awaiting === 1 ? t('client.review.warning.awaitingOne') : t('client.review.warning.awaiting', { count: awaiting });
    return t('client.review.warning.both', { unanswered: questions, awaiting: team });
  }
  if (unanswered > 0) return t('client.review.warning.single', { text: questions });
  if (awaiting > 0) {
    const team =
      awaiting === 1 ? t('client.review.warning.awaitingOneStart') : t('client.review.warning.awaiting', { count: awaiting });
    return t('client.review.warning.single', { text: team });
  }
  return null;
}

function ReviewItem({ question, token }: { question: ClientQuestion; token: string }) {
  const { t } = useTranslation();
  const to = useClientTo();
  const answer = question.sent ?? question.draft;
  const answered = question.answered && answer;
  return (
    <li>
      <Link className="client-review-item" to={to(clientQuestionPath(token, question.number))}>
        <span className="client-review-item__number">{t('client.review.question', { n: question.position })}</span>
        <span className="client-review-item__text">{question.text}</span>
        {answered ? (
          <span className="client-review-item__answer">
            <CheckIcon />
            <span>{answerText(question, answer)}</span>
          </span>
        ) : (
          <span className={`client-review-item__missing client-review-item__missing--${question.state}`}>
            {t(`client.state.${question.state === 'awaiting_confirmation' ? 'awaiting_confirmation' : 'unanswered'}`)}
          </span>
        )}
      </Link>
    </li>
  );
}

/**
 * `client-review-send` (U6): every question with its answer or "No answer", the partial-send warning,
 * and "Send answers (N of M)", which sends every answered question and returns to the link page.
 */
export function ClientReviewPage({ page, token }: { page: ClientPage; token: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const to = useClientTo();
  const preview = useClientPreview();
  const sendAnswers = useSendAnswers(token);
  const reload = useReloadPage(token);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { link, progress, questions } = page;
  // Before the first send the answered drafts wait for "Send"; after it every answer reaches the team at once.
  const ready = questions.some((q) => q.state === 'answered');
  const warning = warningText(progress.unanswered, progress.awaitingConfirmation, t);

  async function send() {
    if (preview || !ready || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await sendAnswers();
      navigate(to(clientLinkPath(token)));
    } catch (cause) {
      setBusy(false);
      if (cause instanceof ConflictError) void reload();
      else setFailed(true);
    }
  }

  return (
    <main className="client-page client-page--card">
      <div className="client-card-top">
        <Link className="client-back-link" to={to(clientLinkPath(token))}>
          <BackIcon />
          {t('client.review.back')}
        </Link>
      </div>

      <h1 className="client-title client-review__title" id={titleId}>
        {t('client.review.title')}
      </h1>
      <p className="client-review__lead">{link.sentOnce ? t('client.review.sentText') : t('client.review.draftText')}</p>

      {warning && (
        <div className="client-warning">
          <AlertIcon />
          <p>{warning}</p>
        </div>
      )}

      <ul className="client-list client-review__list" aria-labelledby={titleId}>
        {questions.map((question) => (
          <ReviewItem key={question.number} question={question} token={token} />
        ))}
      </ul>

      <div className="client-card-actions client-review__actions">
        {failed && (
          <p className="client-card-error" role="alert">
            {t('client.review.sendFailed')}
          </p>
        )}
        <button
          type="button"
          className="client-button client-button--primary client-button--block"
          disabled={preview || !ready || busy}
          onClick={() => void send()}
        >
          <SendIcon />
          {t('client.review.send', { answered: progress.answered, total: progress.total })}
        </button>
        {link.author && <p className="client-review__recipient">{t('client.review.recipient', { name: link.author.name })}</p>}
      </div>
    </main>
  );
}
