import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClientAnswerView, QuestionStatus, QuestionView } from './api';
import { useFormats } from './format';

const STATUS_CLASS: Record<QuestionStatus, string> = {
  answered_by_client: 'status-badge--green',
  awaiting_confirmation: 'status-badge--blue',
  awaiting_client: 'status-badge--blue',
  answer_in_repository: 'status-badge--green',
  no_answer: 'status-badge--orange',
};

/** "C — CSV for 1C", "A, B — «CFO»": the letters, the text of a single option, and the "other" text. */
function answerText(answer: ClientAnswerView, question: QuestionView): string {
  const { letters, other } = answer;
  let text = letters.join(', ');
  if (letters.length === 1 && !other) {
    const option = question.options.find((o) => o.letter === letters[0]);
    if (option) text += ` — ${option.text}`;
  }
  if (other) text += ` — «${other}»`;
  return text;
}

function ClientAnswer({ question }: { question: QuestionView }) {
  const { t } = useTranslation();
  const formats = useFormats();
  const answer = question.clientAnswer;
  if (answer) {
    const sent = answer.sentAt ? ` · ${t('change.question.sent', { date: formats.dayMonthTime(answer.sentAt) })}` : '';
    return (
      <>
        <p className="answer__value">
          {answerText(answer, question)}
          {sent}
        </p>
        {answer.note && <p className="answer__note">{t('change.question.note', { text: answer.note })}</p>}
      </>
    );
  }
  if (question.status === 'awaiting_confirmation') {
    return <p className="answer__value muted">{t('change.question.awaitingConfirmation')}</p>;
  }
  if (question.openLink) {
    return <p className="answer__value muted">{t('change.question.awaitingClient', { name: question.openLink.name })}</p>;
  }
  return <p className="answer__value muted">{t('change.question.notSent')}</p>;
}

/** A question of the change page: number, round, follow-ups, text, why, options with marks, both answers and the status. */
export function QuestionCard({ question }: { question: QuestionView }) {
  const { t } = useTranslation();
  const repoId = useId();
  const clientId = useId();
  return (
    <article className="question-card" aria-label={`Q${question.number}`}>
      <header className="question-card__head">
        <span className="question-card__number mono">Q{question.number}</span>
        {question.round && <span className="chip">{question.round}</span>}
        {question.multiple && <span className="muted question-card__meta">{t('change.question.multiple')}</span>}
        {question.followUpOf.length > 0 && (
          <span className="muted question-card__meta">
            ↳ {t('change.question.followUp', { numbers: question.followUpOf.map((n) => `Q${n}`).join(', ') })}
          </span>
        )}
        <span className={`status-badge ${STATUS_CLASS[question.status]} question-card__status`}>
          {t(`change.question.status.${question.status}`)}
        </span>
      </header>
      <h3 className="question-card__text">{question.text}</h3>
      {question.why && <p className="question-card__why">{t('change.question.why', { text: question.why })}</p>}
      {question.options.length > 0 && (
        <ul className="options">
          {question.options.map((option) => {
            const chosen = option.marks.includes('client') || option.marks.includes('repository');
            return (
              <li key={option.letter} className={chosen ? 'option option--chosen' : 'option'}>
                <span className="option__letter mono">{option.letter}</span>
                <span className="option__text">{option.text}</span>
                <span className="option__marks">
                  {option.marks.includes('recommended') && (
                    <span className="option__mark option__mark--recommended">{t('change.question.marks.recommended')}</span>
                  )}
                  {option.marks.includes('repository') && (
                    <span className="option__mark">
                      ✓ <span>{t('change.question.marks.repository')}</span>
                    </span>
                  )}
                  {option.marks.includes('client') && (
                    <span className="option__mark">
                      ✓ <span>{t('change.question.marks.client')}</span>
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="question-card__answers">
        <section className="answer" aria-labelledby={repoId}>
          <h4 id={repoId} className="answer__label">
            {t('change.question.repositoryAnswer')}
          </h4>
          <p className={question.repositoryAnswer ? 'answer__value' : 'answer__value muted'}>
            {question.repositoryAnswer ?? t('change.question.none')}
          </p>
        </section>
        <section className="answer" aria-labelledby={clientId}>
          <h4 id={clientId} className="answer__label">
            {t('change.question.clientAnswer')}
          </h4>
          <ClientAnswer question={question} />
        </section>
      </div>
    </article>
  );
}
