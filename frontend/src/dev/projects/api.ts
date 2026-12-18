import { useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';

/** A person as the projects API shows it. */
export interface Person {
  id: string;
  name: string | null;
  email: string;
}

/** A row of "My projects" (`GET /api/web/projects`). */
export interface ProjectRow {
  id: string;
  name: string;
  slug: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  activeChanges: number;
  unanswered: number;
  lastUploadAt: string | null;
}

/** A project's page and settings (`GET /api/web/projects/{slug}`): the token is masked. */
export interface Project extends ProjectRow {
  owner: Person | null;
  members: Person[];
  token: { masked: string; last4: string };
  canManageMembers: boolean;
  canCreateLinks: boolean;
}

/** The answer of create and reissue: the only answers that hold the full token. */
export interface IssuedToken {
  project: Project;
  token: string;
  hubUrl: string;
  connect: string[];
}

export const projectsKey = ['web', 'projects'] as const;
export const projectKey = (slug: string) => ['web', 'projects', 'one', slug] as const;
export const candidatesKey = (slug: string, q: string) => ['web', 'projects', 'one', slug, 'candidates', q] as const;

const projectUrl = (slug: string) => `/projects/${encodeURIComponent(slug)}`;

export const projectsApi = {
  list: (signal?: AbortSignal) => webApi.get<{ projects: ProjectRow[] }>('/projects', { signal }),
  create: (name: string) => webApi.post<IssuedToken>('/projects', { name }),
  get: (slug: string, signal?: AbortSignal) => webApi.get<{ project: Project }>(projectUrl(slug), { signal }),
  reissueToken: (slug: string) => webApi.post<IssuedToken>(`${projectUrl(slug)}/token/reissue`, { confirm: true }),
  archive: (slug: string) => webApi.post<{ project: Project }>(`${projectUrl(slug)}/archive`, { confirm: true }),
  memberCandidates: (slug: string, q: string, signal?: AbortSignal) =>
    webApi.get<{ users: Person[] }>(`${projectUrl(slug)}/member-candidates`, { query: { q }, signal }),
  addMember: (slug: string, userId: string) =>
    webApi.post<{ project: Project }>(`${projectUrl(slug)}/members`, { userId }),
  removeMember: (slug: string, userId: string) =>
    webApi.delete<{ project: Project }>(`${projectUrl(slug)}/members/${encodeURIComponent(userId)}`),
};

export function useProjects() {
  return useQuery({ queryKey: projectsKey, queryFn: ({ signal }) => projectsApi.list(signal) });
}

export function useProject(slug: string) {
  return useQuery({
    queryKey: projectKey(slug),
    queryFn: ({ signal }) => projectsApi.get(slug, signal).then((answer) => answer.project),
  });
}

/** "Anna Petrova", or the email when the user has no name. */
export function displayName(person: Person): string {
  return person.name?.trim() || person.email;
}
