import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ApiError, UnauthorizedError } from '../../api/client';
import { paths, projectPath } from '../../app/paths';
import { SignInRedirect } from '../auth/RequireSession';
import { projectKey, projectsApi, projectsKey, type IssuedToken } from './api';
import { Breadcrumbs } from './Breadcrumbs';
import { TokenReveal } from './TokenReveal';
import './projects.css';

export const NAME_MAX = 100;

type NameError = 'required' | 'tooLong' | null;

/** `dev-new-project`: the name form, then the token reveal shown once (the token lives only in this page's state). */
export function NewProjectPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const nameId = useId();
  const hintId = useId();
  const errorId = useId();
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<NameError>(null);
  const [issued, setIssued] = useState<IssuedToken | null>(null);

  const create = useMutation({
    mutationFn: (value: string) => projectsApi.create(value),
    onSuccess: (answer) => {
      queryClient.setQueryData(projectKey(answer.project.slug), answer.project);
      void queryClient.invalidateQueries({ queryKey: projectsKey, exact: true });
      setIssued(answer);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.field === 'name') {
        setNameError(/at most/i.test(error.message) ? 'tooLong' : 'required');
      }
    },
  });

  if (create.error instanceof UnauthorizedError) return <SignInRedirect />;

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setNameError('required');
      return;
    }
    if (value.length > NAME_MAX) {
      setNameError('tooLong');
      return;
    }
    setNameError(null);
    create.mutate(value);
  }

  if (issued) {
    return (
      <section className="page page--narrow page--grey">
        <Breadcrumbs current={t('newProject.title')} />
        <TokenReveal
          issued={issued}
          heading={
            <div className="page__head">
              <h1 className="page__title">{t('token.createdTitle', { name: issued.project.name })}</h1>
              <p className="page__subtitle">{t('token.createdText')}</p>
            </div>
          }
          actions={
            <Link to={projectPath(issued.project.slug)} className="button button--primary">
              {t('token.goToProject')}
            </Link>
          }
        />
      </section>
    );
  }

  const otherError = create.error && !(create.error instanceof ApiError && create.error.field === 'name');

  return (
    <section className="page page--narrow page--grey">
      <Breadcrumbs current={t('newProject.title')} />
      <div className="page__head">
        <h1 className="page__title">{t('newProject.title')}</h1>
        <p className="page__subtitle">{t('newProject.subtitle')}</p>
      </div>
      <form className="card form" noValidate onSubmit={submit}>
        {otherError && (
          <p role="alert" className="notice notice--error">
            {t('newProject.failed')}
          </p>
        )}
        <div className="field">
          <label htmlFor={nameId} className="field__label">
            {t('newProject.nameLabel')}
          </label>
          <input
            id={nameId}
            className="field__input"
            value={name}
            maxLength={NAME_MAX}
            placeholder={t('newProject.namePlaceholder')}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? `${errorId} ${hintId}` : hintId}
            onChange={(event) => setName(event.target.value)}
          />
          {nameError && (
            <p id={errorId} className="field__error">
              {t(nameError === 'required' ? 'newProject.nameRequired' : 'newProject.nameTooLong')}
            </p>
          )}
          <p id={hintId} className="field__hint">
            {t('newProject.nameHint')}
          </p>
        </div>
        <div className="form__actions">
          <button type="submit" className="button button--primary" disabled={create.isPending}>
            {t('newProject.create')}
          </button>
          <Link to={paths.projects} className="link">
            {t('common.cancel')}
          </Link>
        </div>
      </form>
    </section>
  );
}
