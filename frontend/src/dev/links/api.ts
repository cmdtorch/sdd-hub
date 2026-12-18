import { useQuery } from '@tanstack/react-query';
import { webApi } from '../../api/client';
import type { LinkView } from '../changes/api';
import type { Person } from '../projects/api';

export interface QuestionLock {
  reason: 'open_link' | 'answered_before_coding';
  link: { id: string; name: string } | null;
  message: string;
}

export interface FormQuestion {
  number: number;
  round: string | null;
  followUpOf: number[];
  text: string;
  multiple: boolean;
  teamAnswer: string | null;
  clientAnswered: boolean;
  locked: QuestionLock | null;
}

export interface FormFile {
  path: string;
  size: number;
  type: string;
  kind: 'pdf' | 'image' | 'markdown' | 'other';
}

/** The new link form (`GET …/changes/{change}/links/new`): only `sources/` files are offered. */
export interface NewLinkForm {
  change: { id: string; name: string; path: string; archived: boolean; codingStarted: boolean; canCreateLinks: boolean };
  project: { id: string; name: string; slug: string };
  author: Person;
  lifetimeDays: number;
  expiresAt: string;
  questions: FormQuestion[];
  files: FormFile[];
}

export interface NewLinkRequest {
  name: string;
  questions: number[];
  files: string[];
}

const linksUrl = (slug: string, change: string) =>
  `/projects/${encodeURIComponent(slug)}/changes/${encodeURIComponent(change)}/links`;

export const linksApi = {
  form: (slug: string, change: string, signal?: AbortSignal) =>
    webApi.get<NewLinkForm>(`${linksUrl(slug, change)}/new`, { signal }),
  create: (slug: string, change: string, body: NewLinkRequest) =>
    webApi.post<{ link: LinkView }>(linksUrl(slug, change), body),
};

export function useNewLinkForm(slug: string, change: string) {
  return useQuery({
    queryKey: ['web', 'projects', 'one', slug, 'changes', 'one', change, 'new-link'],
    queryFn: ({ signal }) => linksApi.form(slug, change, signal),
    staleTime: 0,
    gcTime: 0,
  });
}
