import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { useCurrentUser } from '../../api/session';
import { paths } from '../../app/paths';
import { authApi, ensureCsrfCookie, GITHUB_SIGN_IN_URL } from './session';
import './auth.css';

/** Sign-in failures the page names; `error` in the address comes from GitHub or the link page. */
export type SignInProblem = 'access_denied' | 'link_expired' | 'github_failed' | 'mail_failed' | 'failed';

const KNOWN: readonly SignInProblem[] = ['access_denied', 'link_expired', 'github_failed', 'mail_failed', 'failed'];

function problemOf(value: string | null): SignInProblem | null {
  return value && (KNOWN as readonly string[]).includes(value) ? (value as SignInProblem) : null;
}

function GitHubIcon() {
  return (
    <svg className="login__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm12-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 0a9 9 0 0 1-9 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** `dev-login`: GitHub, an email link, and the sent / access-denied / link-expired states. */
export function LoginPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const [searchParams] = useSearchParams();
  const emailId = useId();
  const emailErrorId = useId();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<SignInProblem | null>(() => problemOf(searchParams.get('error')));

  if (user) return <Navigate to={paths.projects} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address) {
      setEmailError(true);
      return;
    }
    setEmailError(false);
    setSending(true);
    try {
      await ensureCsrfCookie(queryClient);
      const answer = await authApi.requestEmailLink(address, i18n.resolvedLanguage ?? i18n.language);
      setProblem(null);
      setSentTo(answer.email);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'access_denied') setProblem('access_denied');
      else if (error instanceof ApiError && error.code === 'mail_failed') setProblem('mail_failed');
      else if (error instanceof ApiError && error.code === 'invalid') setEmailError(true);
      else setProblem('failed');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="login">
      <div className="login__inner">
        <span className="login__logo" aria-hidden="true">
          H
        </span>
        <h1 className="login__title">{t('auth.login.title')}</h1>
        <p className="login__subtitle">{t('auth.login.subtitle')}</p>

        <div className="login__card">
          {sentTo ? (
            <div role="status" className="login__sent">
              <h2 className="login__sent-title">{t('auth.login.sentTitle')}</h2>
              <p>{t('auth.login.sentText', { email: sentTo })}</p>
              <button
                type="button"
                className="button button--block"
                onClick={() => {
                  setSentTo(null);
                  setEmail('');
                }}
              >
                {t('auth.login.otherEmail')}
              </button>
            </div>
          ) : (
            <>
              {problem && (
                <p role="alert" className="login__alert">
                  {t(`auth.problem.${problem}`)}
                </p>
              )}
              <a className="button button--primary button--block button--large" href={GITHUB_SIGN_IN_URL}>
                <GitHubIcon />
                {t('auth.login.github')}
              </a>
              <div className="login__divider">
                <span>{t('auth.login.or')}</span>
              </div>
              <form noValidate onSubmit={(event) => void submit(event)}>
                <label htmlFor={emailId} className="field__label">
                  {t('auth.login.emailLabel')}
                </label>
                <input
                  id={emailId}
                  type="email"
                  autoComplete="email"
                  className="field__input"
                  placeholder="anna@lumen.dev"
                  value={email}
                  aria-invalid={emailError || undefined}
                  aria-describedby={emailError ? emailErrorId : undefined}
                  onChange={(event) => setEmail(event.target.value)}
                />
                {emailError && (
                  <p id={emailErrorId} className="field__error">
                    {t('auth.login.emailRequired')}
                  </p>
                )}
                <button type="submit" className="button button--block button--large login__send" disabled={sending}>
                  {t('auth.login.send')}
                </button>
              </form>
            </>
          )}
        </div>
        <p className="login__terms">{t('auth.login.terms')}</p>
      </div>
    </div>
  );
}
