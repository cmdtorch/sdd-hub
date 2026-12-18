import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { TeamRef } from '../teams/api';

/** An entry of the Audit page. `text` is the English reference; the page renders `kind` + `params`. */
export interface AuditEvent {
  id: string;
  at: string;
  actor: { kind: 'user' | 'client' | 'hub'; id: string | null; name: string | null };
  kind: string;
  params: Record<string, unknown>;
  text: string;
  teams: TeamRef[];
}

/** `GET /api/web/admin/audit?teamId=`. */
export interface AuditPage {
  events: AuditEvent[];
  teams: TeamRef[];
  filters: { team: TeamRef | null };
}

export const auditKey = (teamId: string) => ['web', 'admin', 'audit', teamId] as const;

export const auditApi = {
  list: (teamId: string, signal?: AbortSignal) =>
    webApi.get<AuditPage>('/admin/audit', { query: { teamId: teamId || undefined }, signal }),
};

export function useAudit(teamId: string) {
  return useQuery({
    queryKey: auditKey(teamId),
    queryFn: ({ signal }) => auditApi.list(teamId, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}
