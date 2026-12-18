import { useCallback, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ApiError, ConflictError } from '../api/client';
import { clientLinkPath, clientQuestionPath, clientReviewPath } from '../app/paths';
import {
  OTHER,
  isComplete,
  useReloadPage,
  useSaveAnswer,
  type AnswerBody,
  type ClientPage,
  type ClientQuestion,
} from './api';
import { BackIcon, CheckIcon, InfoIcon, PeopleIcon, PlusIcon } from './icons';
import { useClientPreview, useClientTo } from './preview';

interface Choice {
  letters: string[];
  other: string;
  note: string;
}

const EMPTY: AnswerBody = { letters: [], other: null, note: null };

/** What the card shows first: the sent answer, else the draft, else the team answer awaiting confirmation. */
function initialChoice(question: ClientQuestion): Choice {
  const saved = question.sent ?? question.draft;
  if (saved) return { letters: [...saved.letters], other: saved.other ?? '', note: saved.note ?? '' };
  const team = question.teamAnswer;
  if (question.state === 'awaiting_confirmation' && team && team.letters.length > 0) {
    return { letters: [...team.letters], other: team.other ?? '', note: '' };
  }
  return { letters: [], other: '', note: '' };
}

/** The API body of a choice: letters in option order, Other only with X, blank texts as null. */
function bodyOf(question: ClientQuestion, choice: Choice): AnswerBody {
  const letters = question.options.map((o) => o.letter).filter((letter) => choice.letters.includes(letter));
  return {
    letters,
    other: letters.includes(OTHER) ? choice.other.trim() || null : null,
    note: choice.note.trim() || null,
  };
}

function savedBody(question: ClientQuestion): AnswerBody {
  const saved = question.sent ?? question.draft;
  return saved ? { letters: [...saved.letters], other: saved.other, note: saved.note } : EMPTY;
}

const same = (a: AnswerBody, b: AnswerBody) => JSON.stringify(a) === JSON.stringify(b);

type CardError = 'cannotRemove' | 'saveFailed' | null;

interface CardProps {
  page: ClientPage;
  token: string;
  question: ClientQuestion;
}

/**
 * `client-question-card` (U3 draft, U4 sent). Every change is saved on the Hub: as a draft before
 * the first send, sent to the team at once after it. Options save at once, the Other text and the
 * note when the field is left or the client moves on.
 */
function QuestionCard({ page, token, question }: CardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const saveAnswer = useSaveAnswer(token);
  const reload = useReloadPage(token);
  const preview = useClientPreview();
  const clientTo = useClientTo();
  const ids = useId();
  const [choice, setChoice] = useState<Choice>(() => initialChoice(question));
  const [noteOpen, setNoteOpen] = useState(() => !!(question.sent?.note ?? question.draft?.note));
  const [error, setError] = useState<CardError>(null);
  const [touched, setTouched] = useState(false);
  const lastSaved = useRef<AnswerBody | null>(savedBody(question));
  const textsDirty = useRef(false);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const { questions, progress, link } = page;
  const index = questions.findIndex((q) => q.number === question.number);
  const previous = questions[index - 1];
  const next = questions[index + 1];
  const team = question.teamAnswer;
  const teamLetters = team && team.letters.length > 0 ? team.letters : null;
  const otherChosen = choice.letters.includes(OTHER);
  const otherMissing = otherChosen && !choice.other.trim();

  const save = useCallback(
    (value: Choice) => {
      if (preview) return;
      const body = bodyOf(question, value);
      if (lastSaved.current && same(body, lastSaved.current)) return;
      if (question.sent && !isComplete(body)) {
        // A sent answer is replaced only by another answer; an empty Other asks for its text.
        if (body.letters.length === 0) setError('cannotRemove');
        return;
      }
      setError(null);
      lastSaved.current = body;
      chain.current = chain.current
        .then(() => saveAnswer(question.number, body))
        .catch((cause: unknown) => {
          lastSaved.current = null;
          if (cause instanceof ConflictError) {
            void reload();
          } else if (cause instanceof ApiError && cause.code === 'answer_required') {
            setError('cannotRemove');
          } else {
            setError('saveFailed');
          }
        });
    },
    [preview, question, reload, saveAnswer],
  );

  function change(value: Choice, saveNow: boolean) {
    if (preview) return;
    setChoice(value);
    setTouched(true);
    if (saveNow) save(value);
    else textsDirty.current = true;
  }

  function saveTexts() {
    if (!textsDirty.current) return;
    textsDirty.current = false;
    save(choice);
  }

  function pick(letter: string) {
    const letters = question.multiple
      ? choice.letters.includes(letter)
        ? choice.letters.filter((l) => l !== letter)
        : [...choice.letters, letter]
      : [letter];
    change({ ...choice, letters }, true);
  }

  function confirmTeam() {
    if (!team) return;
    const value = { letters: [...team.letters], other: team.other ?? '', note: choice.note };
    change(value, true);
  }

  function go(path: string) {
    saveTexts();
    navigate(clientTo(path));
  }

  const counter = link.sentOnce
    ? t('client.link.sent', { sent: progress.sent, total: progress.total })
    : t('client.link.answered', { answered: progress.answered, total: progress.total });
  const awaiting = question.state === 'awaiting_confirmation' && !touched;
  const hasChoice = choice.letters.length > 0;
  const forward = next ? clientQuestionPath(token, next.number) : clientReviewPath(token);
  const otherId = `${ids}-other`;
  const otherErrorId = `${ids}-other-error`;
  const noteId = `${ids}-note`;

  return (
    <main className="client-page client-page--card">
      <div className="client-card-top">
        <div className="client-card-top__row">
          <Link
            className="client-back-link"
            to={clientTo(clientLinkPath(token))}
            onClick={(event) => {
              event.preventDefault();
              go(clientLinkPath(token));
            }}
          >
            <BackIcon />
            {t('client.link.allQuestions')}
          </Link>
          <span className="client-card-top__counter">{counter}</span>
        </div>
        <ol className="client-segments" aria-label={t('client.link.progressLabel')}>
          {questions.map((q) => (
            <li
              key={q.number}
              className={[
                'client-segments__item',
                q.number === question.number ? 'client-segments__item--current' : '',
                q.answered ? 'client-segments__item--done' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          ))}
        </ol>
      </div>

      <div className="client-card-body">
        <p className="client-question-meta">
          <span>{t('client.question.position', { k: question.position, m: progress.total })}</span>
          <span className="client-chip">{t(`client.question.round.${question.roundKind}`)}</span>
        </p>
        <h1 className="client-question-title">{question.text}</h1>

        {question.why && (
          <div className="client-why">
            <InfoIcon />
            <p>
              <strong>{t('client.question.why')}.</strong> <span>{question.why}</span>
            </p>
          </div>
        )}

        {team && teamLetters && (
          <div className="client-team">
            <p className="client-team__text">
              <strong>{t('client.question.teamLetters', { letters: teamLetters.join(', ') })}</strong>
              {awaiting && <> {t('client.question.teamHint')}</>}
            </p>
            {awaiting && (
              <button type="button" className="client-button client-button--primary" onClick={confirmTeam} disabled={preview}>
                <CheckIcon />
                {t('client.question.confirm', { letters: teamLetters.join(', ') })}
              </button>
            )}
          </div>
        )}
        {team && !teamLetters && (
          <div className="client-team">
            <p className="client-team__text">{t('client.question.teamText', { text: team.text })}</p>
          </div>
        )}

        <fieldset className="client-options">
          <legend className="client-options__hint">
            {question.multiple ? t('client.question.chooseAll') : t('client.question.chooseOne')}
          </legend>
          {question.options.map((option) => {
            const checked = choice.letters.includes(option.letter);
            const suggested = !!teamLetters?.includes(option.letter);
            return (
              <label key={option.letter} className={`client-option${checked ? ' client-option--checked' : ''}`}>
                <input
                  className="client-option__input"
                  type={question.multiple ? 'checkbox' : 'radio'}
                  name={`question-${question.number}`}
                  value={option.letter}
                  checked={checked}
                  disabled={preview}
                  onChange={() => pick(option.letter)}
                />
                <span className="client-option__body">
                  <span className="client-option__text">
                    <b>{option.letter}.</b> {option.text}
                  </span>
                  {suggested && (
                    <span className="client-option__badge">
                      <PeopleIcon />
                      {t('client.question.suggested')}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        {otherChosen && (
          <div className="client-field">
            <label className="client-field__label" htmlFor={otherId}>
              {t('client.question.otherLabel')}
            </label>
            <textarea
              id={otherId}
              className="client-field__input"
              rows={2}
              value={choice.other}
              disabled={preview}
              aria-invalid={otherMissing}
              aria-describedby={otherMissing ? otherErrorId : undefined}
              onChange={(event) => change({ ...choice, other: event.target.value }, false)}
              onBlur={saveTexts}
            />
            {otherMissing && (
              <p className="client-field__error" id={otherErrorId}>
                {t('client.question.otherRequired')}
              </p>
            )}
          </div>
        )}

        {noteOpen ? (
          <div className="client-field">
            <label className="client-field__label" htmlFor={noteId}>
              {t('client.question.note')}
            </label>
            <textarea
              id={noteId}
              className="client-field__input"
              rows={3}
              value={choice.note}
              disabled={preview}
              onChange={(event) => change({ ...choice, note: event.target.value }, false)}
              onBlur={saveTexts}
            />
          </div>
        ) : (
          <button type="button" className="client-add-note" onClick={() => setNoteOpen(true)} disabled={preview}>
            <PlusIcon />
            {t('client.question.addNote')}
          </button>
        )}

        {error && (
          <p className="client-card-error" role="alert">
            {t(`client.question.${error}`)}
          </p>
        )}
      </div>

      <div className="client-card-actions">
        <button
          type="button"
          className="client-button"
          onClick={() => go(previous ? clientQuestionPath(token, previous.number) : clientLinkPath(token))}
        >
          {t('client.question.back')}
        </button>
        <button type="button" className="client-button client-button--primary client-button--grow" onClick={() => go(forward)}>
          {hasChoice ? t('client.question.next') : t('client.question.skip')}
        </button>
      </div>
    </main>
  );
}

/** `/l/{token}/q/{number}`: the card of a question on the link, or the link page for another number. */
export function QuestionCardPage({ page, token }: { page: ClientPage; token: string }) {
  const { number } = useParams();
  const clientTo = useClientTo();
  const question = page.questions.find((q) => String(q.number) === number);
  if (!question) return <Navigate to={clientTo(clientLinkPath(token))} replace />;
  return <QuestionCard key={question.number} page={page} token={token} question={question} />;
}
