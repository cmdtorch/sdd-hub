import type { QueryClient } from '@tanstack/react-query';
import { CSRF_COOKIE, readCookie, webApi } from '../../api/client';
import { currentUserKey, type CurrentUser } from '../../api/session';

/**
 * Makes sure the `hub_csrf` cookie exists before the first POST: the backend sets it on any
 * `/api/web` GET, so this reads `/me` (a 401 is expected when not signed in).
 */
export async function ensureCsrfCookie(queryClient: QueryClient): Promise<void> {
  if (readCookie(CSRF_COOKIE)) return;
  await queryClient
    .fetchQuery({
      queryKey: currentUserKey,
      queryFn: ({ signal }) => webApi.get<CurrentUser>('/me', { signal }),
      staleTime: 0,
    })
    .catch(() => undefined);
}

export interface SignedIn extends CurrentUser {
  redirect: string;
}

export const authApi = {
  requestEmailLink: (email: string, language: string) =>
    webApi.post<{ email: string }>('/auth/email', { email, language }),
  consume: (token: string) => webApi.post<SignedIn>('/auth/email/consume', { token }),
};

/** Where "Sign in with GitHub" goes: the backend redirects to GitHub. */
export const GITHUB_SIGN_IN_URL = '/api/web/auth/github';
