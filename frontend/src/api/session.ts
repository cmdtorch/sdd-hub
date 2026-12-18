import { useQuery } from '@tanstack/react-query';
import { webApi } from './client';

export type Role = 'admin' | 'developer';

export interface CurrentUser {
  id: string;
  name: string | null;
  email: string;
  role: Role;
}

export const currentUserKey = ['web', 'me'] as const;

/** The signed-in user (`GET /api/web/me`); a 401 surfaces as `UnauthorizedError`. */
export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: ({ signal }) => webApi.get<CurrentUser>('/me', { signal }),
    staleTime: 60_000,
  });
}

/** "Anna Petrova" → "AP"; falls back to the email's first letter. */
export function initials(user: Pick<CurrentUser, 'name' | 'email'>): string {
  const words = (user.name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return user.email.charAt(0).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
