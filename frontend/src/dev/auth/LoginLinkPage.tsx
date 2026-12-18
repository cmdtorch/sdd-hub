import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { currentUserKey, type CurrentUser } from '../../api/session';
import { paths } from '../../app/paths';
import { authApi, ensureCsrfCookie } from './session';
import type { SignInProblem } from './LoginPage';
import './auth.css';

/** The page of a sign-in or invitation letter: posts its token once and lands on "My projects". */
export function LoginLinkPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const started = useRef(false);
  const token = searchParams.get('token') ?? '';

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const fail = (problem: SignInProblem) => navigate(`${paths.login}?error=${problem}`, { replace: true });
    if (!token) {
      fail('link_expired');
      return;
    }
    void (async () => {
      try {
        await ensureCsrfCookie(queryClient);
        const { redirect, ...user } = await authApi.consume(token);
        queryClient.setQueryData<CurrentUser>(currentUserKey, user);
        navigate(redirect?.startsWith('/') ? redirect : paths.projects, { replace: true });
      } catch (error) {
        if (error instanceof ApiError && (error.code === 'access_denied' || error.code === 'link_expired')) {
          fail(error.code);
        } else if (error instanceof ApiError && error.status === 400) {
          fail('link_expired');
        } else {
          fail('failed');
        }
      }
    })();
  }, [navigate, queryClient, token]);

  return (
    <div className="login">
      <div className="login__inner">
        <span className="login__logo" aria-hidden="true">
          H
        </span>
        <p className="login__subtitle" role="status">
          {t('auth.link.signingIn')}
        </p>
      </div>
    </div>
  );
}
