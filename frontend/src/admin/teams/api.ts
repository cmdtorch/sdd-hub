import { useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { Role } from '../../api/session';

/** A project as the teams API names it. */
export interface ProjectRef {
  id: string;
  name: string;
  slug: string;
  archived: boolean;
}

export interface TeamRef {
  id: string;
  name: string;
}

/** A member of a team (`person` of backend/hub/teams/read_models.py). */
export interface TeamPerson {
  id: string;
  name: string | null;
  email: string;
  role: Role;
  access: 'open' | 'closed';
  /** Only on a team's page: the other teams the member is in. */
  otherTeams?: TeamRef[];
}

export interface Team extends TeamRef {
  createdAt: string;
  memberCount: number;
  projectCount: number;
  members: TeamPerson[];
  projects: ProjectRef[];
}

/** `GET /api/web/admin/teams`: every team, and the projects open to no team. */
export interface TeamsPage {
  teams: Team[];
  projectsWithoutTeams: ProjectRef[];
}

export interface Candidate {
  id: string;
  name: string | null;
  email: string;
  role: Role;
}

export const teamsKey = ['web', 'admin', 'teams'] as const;
export const teamKey = (id: string) => ['web', 'admin', 'teams', 'one', id] as const;
export const teamCandidatesKey = (id: string, q: string) => ['web', 'admin', 'teams', 'one', id, 'candidates', q] as const;

const teamUrl = (id: string) => `/admin/teams/${encodeURIComponent(id)}`;

export const teamsApi = {
  list: (signal?: AbortSignal) => webApi.get<TeamsPage>('/admin/teams', { signal }),
  create: (name: string) => webApi.post<{ team: Team }>('/admin/teams', { name }),
  get: (id: string, signal?: AbortSignal) => webApi.get<{ team: Team }>(teamUrl(id), { signal }),
  rename: (id: string, name: string) => webApi.patch<{ team: Team }>(teamUrl(id), { name }),
  remove: (id: string) => webApi.post<TeamsPage>(`${teamUrl(id)}/delete`, { confirm: true }),
  memberCandidates: (id: string, q: string, signal?: AbortSignal) =>
    webApi.get<{ users: Candidate[] }>(`${teamUrl(id)}/member-candidates`, { query: { q }, signal }),
  addMember: (id: string, userId: string) => webApi.post<{ team: Team }>(`${teamUrl(id)}/members`, { userId }),
  removeMember: (id: string, userId: string) =>
    webApi.delete<{ team: Team }>(`${teamUrl(id)}/members/${encodeURIComponent(userId)}`),
};

/** Every team (also the chips of the user forms). */
export function useTeams() {
  return useQuery({ queryKey: teamsKey, queryFn: ({ signal }) => teamsApi.list(signal) });
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: teamKey(id),
    queryFn: ({ signal }) => teamsApi.get(id, signal).then((answer) => answer.team),
    retry: false,
  });
}
