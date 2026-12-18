import { useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { Role } from '../../api/session';
import type { TeamRef } from '../teams/api';

export interface PersonRef {
  id: string;
  name: string | null;
  email: string;
}

/** A row of the admin Projects page (`GET /api/web/admin/projects`). */
export interface AdminProjectRow {
  id: string;
  name: string;
  slug: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  owner: PersonRef | null;
  teams: TeamRef[];
  activeChanges: number;
  openLinks: number;
  lastUploadAt: string | null;
}

/** Someone who sees the project, with every reason. */
export interface Viewer extends PersonRef {
  role: Role;
  reasons: { owner: boolean; member: boolean; administrator: boolean; teams: string[] };
}

export interface AdminProjectLink {
  id: string;
  name: string;
  project: { id: string; name: string; slug: string };
  change: string;
  author: PersonRef | null;
  open: boolean;
  closeReason: string | null;
  questions: number;
  sent: number;
}

/** A project's admin page (`GET /api/web/admin/projects/{slug}`). */
export interface AdminProject extends AdminProjectRow {
  members: PersonRef[];
  token: { masked: string; last4: string };
  whoSees: Viewer[];
  links: AdminProjectLink[];
}

export const adminProjectsKey = ['web', 'admin', 'projects'] as const;
export const adminProjectKey = (slug: string) => ['web', 'admin', 'projects', 'one', slug] as const;

const projectUrl = (slug: string) => `/admin/projects/${encodeURIComponent(slug)}`;

export const adminProjectsApi = {
  list: (signal?: AbortSignal) => webApi.get<{ projects: AdminProjectRow[] }>('/admin/projects', { signal }),
  get: (slug: string, signal?: AbortSignal) => webApi.get<{ project: AdminProject }>(projectUrl(slug), { signal }),
  setTeams: (slug: string, teamIds: string[]) =>
    webApi.put<{ project: AdminProject }>(`${projectUrl(slug)}/teams`, { teamIds }),
};

export function useAdminProjects() {
  return useQuery({
    queryKey: adminProjectsKey,
    queryFn: ({ signal }) => adminProjectsApi.list(signal).then((answer) => answer.projects),
  });
}

export function useAdminProject(slug: string) {
  return useQuery({
    queryKey: adminProjectKey(slug),
    queryFn: ({ signal }) => adminProjectsApi.get(slug, signal).then((answer) => answer.project),
    retry: false,
  });
}
