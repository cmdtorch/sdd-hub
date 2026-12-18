import { useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { Role } from '../../api/session';
import type { ProjectRef, TeamRef } from '../teams/api';

export type Access = 'open' | 'closed';

/** A row of the Users page (`GET /api/web/admin/users`). */
export interface UserRow {
  id: string;
  name: string | null;
  email: string;
  role: Role;
  access: Access;
  configuredAdmin: boolean;
  teams: TeamRef[];
  /** `all` for administrators ("All · N"). */
  projects: { all: boolean; count: number };
  createdAt: string;
  lastSignInAt: string | null;
}

export interface UsersPage {
  users: UserRow[];
  /** Developers with open access who see no project. */
  noProjectUsers: { id: string; name: string | null; email: string }[];
  /** The viewer is the configured administrator: gives and takes the Administrator role. */
  canManageRoles: boolean;
}

/** Why a user sees a project. */
export interface Via {
  teams: string[];
  owner: boolean;
  member: boolean;
}

export interface UserLink {
  id: string;
  name: string;
  project: { id: string; name: string; slug: string };
  change: string;
  open: boolean;
  closeReason: string | null;
  questions: number;
  sent: number;
}

/** A user's admin page (`GET /api/web/admin/users/{id}`). */
export interface UserDetail {
  id: string;
  name: string | null;
  email: string;
  role: Role;
  access: Access;
  configuredAdmin: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  teams: TeamRef[];
  projects: { all: boolean; items: (ProjectRef & { via: Via })[] };
  links: UserLink[];
  can: { changeRole: boolean; editTeams: boolean; closeAccess: boolean };
}

export interface InviteRequest {
  email: string;
  name?: string;
  role: Role;
  teamIds: string[];
  language?: string;
}

export const usersKey = ['web', 'admin', 'users'] as const;
export const userKey = (id: string) => ['web', 'admin', 'users', 'one', id] as const;
export const previewKey = (teamIds: string[]) => ['web', 'admin', 'users', 'preview', ...teamIds] as const;

const userUrl = (id: string) => `/admin/users/${encodeURIComponent(id)}`;

export const usersApi = {
  list: (signal?: AbortSignal) => webApi.get<UsersPage>('/admin/users', { signal }),
  previewProjects: (teamIds: string[], signal?: AbortSignal) =>
    webApi.get<{ projects: ProjectRef[] }>('/admin/users/preview-projects', { query: { teamId: teamIds }, signal }),
  invite: (body: InviteRequest) => webApi.post<{ email: string; user: UserDetail }>('/admin/users', body),
  get: (id: string, signal?: AbortSignal) => webApi.get<UserDetail>(userUrl(id), { signal }),
  setRole: (id: string, role: Role) => webApi.put<UserDetail>(`${userUrl(id)}/role`, { role }),
  setTeams: (id: string, teamIds: string[]) => webApi.put<UserDetail>(`${userUrl(id)}/teams`, { teamIds }),
  closeAccess: (id: string) => webApi.post<UserDetail>(`${userUrl(id)}/close-access`, { confirm: true }),
};

export function useUsers() {
  return useQuery({ queryKey: usersKey, queryFn: ({ signal }) => usersApi.list(signal) });
}

export function useUser(id: string) {
  return useQuery({ queryKey: userKey(id), queryFn: ({ signal }) => usersApi.get(id, signal), retry: false });
}

/** "Anna Petrova", or the email when the user has no name. */
export function displayName(person: { name: string | null; email: string }): string {
  return person.name?.trim() || person.email;
}
