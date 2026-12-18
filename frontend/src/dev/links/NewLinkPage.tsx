import { useQueryClient } from '@tanstack/react-query';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, ConflictError, NotFoundError, UnauthorizedError } from '../../api/client';
import { changePath, projectPath } from '../../app/paths';
import { formatDayMonth } from '../../i18n/formatDate';
import { SignInRedirect } from '../auth/RequireSession';
import { changesKey } from '../changes/api';
import { useFileMeta } from '../changes/FilesPanel';
import { TrailBreadcrumbs } from '../changes/shared';
import { displayName } from '../projects/api';
import '../projects/projects.css';
import { linksApi, useNewLinkForm, type FormQuestion, type NewLinkForm } from './api';
import './links.css';

const NAME_MAX = 120;

function LockIcon() {
  return (
    <svg className="icon icon--small" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/** The (i) of the "one open link per question" note. */
function InfoIcon() {
  return (
    <svg className="new-link__info-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5.5M12 7.5v.01" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function QuestionRow({ question, checked, onToggle }: { question: FormQuestion; checked: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const lock = question.locked;
  let lockText: string | null = null;
  if (lock?.reason === 'open_link') lockText = t('newLink.locked.openLink', { name: lock.link?.name ?? '' });
  else if (lock?.reason === 'answered_before_coding') lockText = t('newLink.locked.answeredBeforeCoding');
  const extra =
    lock?.reason === 'open_link'
      ? question.clientAnswered
        ? t('newLink.locked.clientAnswered')
        : question.teamAnswer
          ? t('newLink.locked.awaitingConfirmation')
          : null
      : null;
  return (
    <li className={lock ? 'pick pick--locked' : 'pick'}>
      <label className="pick__label">
        <input type="checkbox" className="pick__box" checked={checked} disabled={!!lock} onChange={onToggle} />
        <span className="pick__body">
          <span className="pick__head">
            <span className="mono pick__number">Q{question.number}</span>{' '}
            {question.round && <span className="chip">{question.round}</span>}
            {question.followUpOf.length > 0 && (
              <span className="muted pick__meta">
                {' '}
                {t('change.question.followUp', { numbers: question.followUpOf.map((n) => `Q${n}`).join(', ') })}
              </span>
            )}
          </span>
          <span className="pick__text"> {question.text}</span>
        </span>
      </label>
      {lockText && (
        <p className="pick__lock">
          <LockIcon />
          <span>{lockText}</span>
          {extra && <span className="pick__extra">{extra}</span>}
        </p>
      )}
      {!lock && question.teamAnswer && <p className="pick__hint">{t('newLink.teamAnswer')}</p>}
    </li>
  );
}

function errorText(error: unknown, t: ReturnType<typeof useTranslation>['t']): string {
  if (error instanceof ConflictError) {
    const known = ['question_locked', 'answered_before_coding', 'change_archived', 'project_archived'] as const;
    const code = known.find((c) => c === error.code);
    if (code) return t(`newLink.errors.${code}`);
  }
  return t('newLink.errors.failed');
}

function Form({ form, slug, name }: { form: NewLinkForm; slug: string; name: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meta = useFileMeta();
  const nameId = useId();
  const nameHintId = useId();
  const nameErrorId = useId();
  const questionsId = useId();
  const filesId = useId();
  const previewId = useId();
  const [linkName, setLinkName] = useState('');
  const [chosen, setChosen] = useState<number[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [nameError, setNameError] = useState<string | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const available = form.questions.filter((q) => !q.locked).length;
  const lockLinks = useMemo(() => {
    const names = new Map<string, string>();
    for (const q of form.questions) if (q.locked?.reason === 'open_link' && q.locked.link) names.set(q.locked.link.id, q.locked.link.name);
    return [...names.values()];
  }, [form.questions]);
  const back = changePath(slug, name);
  const language = i18n.resolvedLanguage ?? i18n.language;

  const toggle = (list: number[], value: number) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = linkName.trim();
    const nameProblem = !trimmed ? t('newLink.nameRequired') : trimmed.length > NAME_MAX ? t('newLink.nameTooLong') : null;
    const questionsProblem = chosen.length === 0 ? t('newLink.questionRequired') : null;
    setNameError(nameProblem);
    setQuestionsError(questionsProblem);
    setFailure(null);
    if (nameProblem || questionsProblem) return;

    setBusy(true);
    try {
      const questions = form.questions.map((q) => q.number).filter((n) => chosen.includes(n));
      await linksApi.create(slug, name, { name: trimmed, questions, files });
      await queryClient.invalidateQueries({ queryKey: changesKey(slug) });
      navigate(back);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        navigate('/login', { replace: true });
        return;
      }
      if (error instanceof ApiError && error.status === 422 && error.field === 'name') setNameError(t('newLink.nameRequired'));
      else if (error instanceof ApiError && error.status === 422 && error.field === 'questions') setQuestionsError(t('newLink.questionRequired'));
      else setFailure(errorText(error, t));
      setBusy(false);
    }
  };

  const count = chosen.length;
  return (
    <form className="new-link" onSubmit={submit} noValidate>
      <div className="new-link__main">
        <div className="card new-link__card">
          <label htmlFor={nameId} className="field__label">
            {t('newLink.name')}
          </label>
          <input
            id={nameId}
            type="text"
            className="field__input"
            value={linkName}
            maxLength={NAME_MAX + 20}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? `${nameErrorId} ${nameHintId}` : nameHintId}
            onChange={(event) => {
              setLinkName(event.target.value);
              if (nameError) setNameError(null);
            }}
          />
          {nameError && (
            <p id={nameErrorId} className="field__error">
              {nameError}
            </p>
          )}
          <p id={nameHintId} className="field__hint">
            {t('newLink.nameHint')}
          </p>
        </div>

        <section className="card new-link__card new-link__card--list" aria-labelledby={questionsId}>
          <h2 id={questionsId} className="new-link__title">
            {t('newLink.questions')}
            <span className="muted new-link__count"> · {t('newLink.chosen', { chosen: count, available })}</span>
          </h2>
          {questionsError && <p className="field__error new-link__error">{questionsError}</p>}
          {lockLinks.length > 0 && (
            <p className="new-link__info" role="note">
              <InfoIcon />
              <span>
                {t(lockLinks.length === 1 ? 'newLink.oneOpenLink' : 'newLink.oneOpenLinkMany', {
                  names: lockLinks.map((n) => `«${n}»`).join(', '),
                })}
              </span>
            </p>
          )}
          <ul className="pick-list">
            {form.questions.map((question) => (
              <QuestionRow
                key={question.number}
                question={question}
                checked={chosen.includes(question.number)}
                onToggle={() => {
                  setChosen((list) => toggle(list, question.number));
                  setQuestionsError(null);
                }}
              />
            ))}
          </ul>
        </section>

        <section className="card new-link__card new-link__card--list" aria-labelledby={filesId}>
          <h2 id={filesId} className="new-link__title">
            {t('newLink.attachments')}
            <span className="muted new-link__count"> · {t('newLink.attachmentsChosen', { count: files.length })}</span>
          </h2>
          <p className="new-link__hint">{t('newLink.attachmentsHint')}</p>
          {form.files.length === 0 ? (
            <p className="muted new-link__hint">{t('newLink.noFiles')}</p>
          ) : (
            <ul className="pick-list">
              {form.files.map((file) => (
                <li key={file.path} className="pick">
                  <label className="pick__label">
                    <input
                      type="checkbox"
                      className="pick__box"
                      value={file.path}
                      checked={files.includes(file.path)}
                      onChange={() =>
                        setFiles((list) => (list.includes(file.path) ? list.filter((p) => p !== file.path) : [...list, file.path]))
                      }
                    />
                    <span className="pick__body">
                      <span className="mono pick__path">{file.path}</span>
                      <span className="muted pick__meta"> {meta(file)}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="card new-link__preview" aria-labelledby={previewId}>
        <h2 id={previewId} className="new-link__title">
          {t('newLink.preview.title')}
        </h2>
        <div className="client-preview">
          <p className="client-preview__by">{t('newLink.preview.sentBy', { name: displayName(form.author) })}</p>
          <p className={linkName.trim() ? 'client-preview__name' : 'client-preview__name muted'}>
            {linkName.trim() || t('newLink.preview.namePlaceholder')}
          </p>
          <p className="client-preview__line">{t('newLink.preview.questions', { count })}</p>
          <p className="client-preview__line">{t('newLink.preview.attachments', { count: files.length })}</p>
        </div>
        <h3 className="new-link__term">{t('newLink.preview.term')}</h3>
        <p className="new-link__term-text">
          {t('newLink.preview.open', { count: form.lifetimeDays, date: formatDayMonth(form.expiresAt, language) })}
        </p>
        {failure && (
          <p role="alert" className="notice notice--error">
            {failure}
          </p>
        )}
        <button type="submit" className="button button--primary button--block button--large" disabled={busy}>
          {t('newLink.create')}
        </button>
        <Link to={back} className="link new-link__cancel">
          {t('newLink.cancel')}
        </Link>
      </aside>
    </form>
  );
}

/** `dev-new-link`: name, questions (locked ones shown), `sources/` attachments and what the client will see. */
export function NewLinkPage() {
  const { t } = useTranslation();
  const { slug = '', change: name = '' } = useParams();
  const { data, error, isPending } = useNewLinkForm(slug, name);

  if (error instanceof UnauthorizedError) return <SignInRedirect />;
  if (error instanceof NotFoundError) {
    return (
      <section className="page page--grey">
        <h1 className="page__title">{t('change.notFound')}</h1>
      </section>
    );
  }
  if (error) {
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

  return (
    <section className="page page--grey new-link-page">
      <TrailBreadcrumbs
        projects={false}
        trail={[
          { label: data.project.name, to: projectPath(data.project.slug) },
          { label: data.change.name, to: changePath(data.project.slug, data.change.name) },
          { label: t('newLink.crumb') },
        ]}
      />
      <div className="page__head">
        <h1 className="page__title">{t('newLink.title')}</h1>
        <p className="page__subtitle">{t('newLink.subtitle')}</p>
      </div>
      {data.change.canCreateLinks ? (
        <Form form={data} slug={slug} name={name} />
      ) : (
        <>
          <p className="notice notice--error">{t('newLink.archived')}</p>
          <Link to={changePath(slug, name)} className="link">
            {t('newLink.cancel')}
          </Link>
        </>
      )}
    </section>
  );
}
