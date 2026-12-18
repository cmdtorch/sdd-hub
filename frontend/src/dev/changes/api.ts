import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { Person } from '../projects/api';

export type ChangeTab = 'active' | 'archived' | 'all';
export type QuestionFilter = 'all' | 'unanswered' | 'answered';
export type QuestionStatus =
  | 'answered_by_client'
  | 'awaiting_confirmation'
  | 'awaiting_client'
  | 'answer_in_repository'
  | 'no_answer';

/** A row of a project's "Changes" tab (`GET /api/web/projects/{slug}/changes`). */
export interface ChangeRow {
  id: string;
  name: string;
  branch: string | null;
  status: 'active' | 'archived';
  archived: boolean;
  unanswered: number;
  links: { open: number; closed: number };
  lastUploadAt: string | null;
  path: string;
}

export interface ChangeList {
  status: ChangeTab;
  tabs: Record<ChangeTab, number>;
  changes: ChangeRow[];
}

export interface OptionView {
  letter: string;
  text: string;
  marks: Array<'recommended' | 'repository' | 'client'>;
}

export interface ClientAnswerView {
  letters: string[];
  other: string | null;
  note: string | null;
  sentAt: string | null;
  link: { id: string; name: string };
}

export interface QuestionView {
  number: number;
  round: string | null;
  followUpOf: number[];
  text: string;
  why: string | null;
  multiple: boolean;
  recommended: string | null;
  options: OptionView[];
  repositoryAnswer: string | null;
  clientAnswer: ClientAnswerView | null;
  status: QuestionStatus;
  answered: boolean;
  openLink: { id: string; name: string } | null;
}

/** A link as the change page lists it (also the answer of create and close). */
export interface LinkView {
  id: string;
  name: string;
  status: 'open' | 'closed';
  closeReason: string | null;
  createdAt: string;
  expiresAt: string;
  closedAt: string | null;
  questions: number[];
  sent: number;
  total: number;
  lastSentAt: string | null;
  attachments: number;
  url: string;
  author: Person | null;
}

export interface FileView {
  path: string;
  size: number;
  sha256: string;
  type: string;
  kind: 'pdf' | 'image' | 'markdown' | 'other';
  service: boolean;
  uploaded: boolean;
  links: Array<{ id: string; name: string; open: boolean }>;
}

/** A change page (`GET /api/web/projects/{slug}/changes/{change}`). */
export interface ChangePageData {
  change: {
    id: string;
    name: string;
    branch: string | null;
    status: 'active' | 'archived';
    archived: boolean;
    archivedAt: string | null;
    schema: string | null;
    kitVersion: string | null;
    lastUploadAt: string | null;
    codingStarted: boolean;
    codingStartedAt: string | null;
    projectArchived: boolean;
    canCreateLinks: boolean;
    path: string;
  };
  project: { id: string; name: string; slug: string };
  counters: { total: number; answered: number; unanswered: number; awaitingClient: number };
  filter: QuestionFilter;
  filters: Record<QuestionFilter, number>;
  questions: QuestionView[];
  states: { staleUploadDays: number | null; noQuestions: boolean; allAnswered: boolean };
  links: LinkView[];
  files: FileView[];
}

const changesUrl = (slug: string) => `/projects/${encodeURIComponent(slug)}/changes`;
const changeUrl = (slug: string, name: string) => `${changesUrl(slug)}/${encodeURIComponent(name)}`;

/** Where the website reads a file of the latest upload (an attachment download). */
export function changeFileUrl(slug: string, name: string, path: string): string {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `/api/web${changeUrl(slug, name)}/files/${encoded}`;
}

export const changesKey = (slug: string) => ['web', 'projects', 'one', slug, 'changes'] as const;
export const changeKey = (slug: string, name: string) => [...changesKey(slug), 'one', name] as const;

export const changesApi = {
  list: (slug: string, status: ChangeTab, signal?: AbortSignal) =>
    webApi.get<ChangeList>(changesUrl(slug), { query: { status }, signal }),
  get: (slug: string, name: string, filter: QuestionFilter, signal?: AbortSignal) =>
    webApi.get<ChangePageData>(changeUrl(slug, name), { query: { filter }, signal }),
  closeLink: (id: string) => webApi.post<{ link: LinkView }>(`/links/${encodeURIComponent(id)}/close`, { confirm: true }),
};

export function useChanges(slug: string, status: ChangeTab) {
  return useQuery({
    queryKey: [...changesKey(slug), 'list', status],
    queryFn: ({ signal }) => changesApi.list(slug, status, signal),
    placeholderData: keepPreviousData,
  });
}

export function useChange(slug: string, name: string, filter: QuestionFilter) {
  return useQuery({
    queryKey: [...changeKey(slug, name), filter],
    queryFn: ({ signal }) => changesApi.get(slug, name, filter, signal),
    placeholderData: keepPreviousData,
  });
}
