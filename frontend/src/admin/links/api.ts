import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { TeamRef } from '../teams/api';

/** A row of the admin Links page (`GET /api/web/admin/links`). */
export interface AdminLinkRow {
  id: string;
  name: string;
  project: { id: string; name: string; slug: string };
  projectArchived: boolean;
  change: string;
  changePath: string;
  teams: TeamRef[];
  /** `noAccess`: the author no longer sees the project (or lost access to the Hub). */
  author: { id: string; name: string | null; email: string; noAccess: boolean } | null;
  status: 'open' | 'closed';
  open: boolean;
  closeReason: string | null;
  createdAt: string;
  expiresAt: string;
  closedAt: string | null;
  questions: number;
  sent: number;
  url: string;
}

export interface AdminLinksPage {
  links: AdminLinkRow[];
  teams: TeamRef[];
  filters: {
    team: TeamRef | null;
    onlyOpen: boolean;
    author: { id: string; name: string | null; email: string } | null;
    project: { id: string; name: string; slug: string } | null;
  };
}

/** The filters of the page, as its address keeps them (`?team=&open=1&author=&project=`). */
export interface LinksFilter {
  teamId?: string;
  open?: boolean;
  authorId?: string;
  project?: string;
}

export const adminLinksKey = (filter: LinksFilter) =>
  ['web', 'admin', 'links', filter.teamId ?? '', filter.open ? 'open' : 'all', filter.authorId ?? '', filter.project ?? ''] as const;

export const adminLinksApi = {
  list: (filter: LinksFilter, signal?: AbortSignal) =>
    webApi.get<AdminLinksPage>('/admin/links', {
      query: {
        teamId: filter.teamId || undefined,
        open: filter.open ? 'true' : undefined,
        authorId: filter.authorId || undefined,
        project: filter.project || undefined,
      },
      signal,
    }),
};

export function useAdminLinks(filter: LinksFilter) {
  return useQuery({
    queryKey: adminLinksKey(filter),
    queryFn: ({ signal }) => adminLinksApi.list(filter, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}
