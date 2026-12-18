import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { clientApi } from '../api/client';
import { useClientPreview } from './preview';

/** Shapes of `/api/client/{token}` (backend/hub/client/read_models.py `link_page`). */
export interface ClientOption {
  letter: string;
  text: string;
}

export interface ClientAnswer {
  letters: string[];
  other: string | null;
  note: string | null;
}

/** The repository answer as the card shows it: letters before " — ", the rest fills Other. */
export interface TeamAnswer {
  text: string;
  letters: string[];
  other: string | null;
}

export type QuestionState = 'sent' | 'answered' | 'awaiting_confirmation' | 'unanswered';
export type RoundKind = 'general' | 'technical' | 'clarification';

export interface ClientQuestion {
  number: number;
  position: number;
  round: string;
  roundKind: RoundKind;
  text: string;
  why: string | null;
  multiple: boolean;
  options: ClientOption[];
  teamAnswer: TeamAnswer | null;
  draft: ClientAnswer | null;
  sent: (ClientAnswer & { sentAt: string | null }) | null;
  answered: boolean;
  state: QuestionState;
}

export type CloseReason = 'manual' | 'expired' | 'archived' | 'coding' | 'project archived';

export interface ClientMaterial {
  path: string;
  name: string;
  type: string;
  kind: 'pdf' | 'image' | 'markdown' | 'other' | string;
  size: number | null;
  url: string;
}

export interface ClientPage {
  project: { name: string };
  link: {
    name: string;
    status: 'open' | 'closed';
    author: { name: string } | null;
    createdAt: string;
    expiresAt: string | null;
    closedAt: string | null;
    closeReason: CloseReason | null;
    closedBy: { name: string } | null;
    sentOnce: boolean;
  };
  progress: {
    total: number;
    answered: number;
    sent: number;
    unanswered: number;
    awaitingConfirmation: number;
    minutes: number;
    continueFrom: number | null;
  };
  materials: ClientMaterial[];
  questions: ClientQuestion[];
}

/** The body of `PUT /api/client/{token}/questions/{number}/answer`. */
export interface AnswerBody {
  letters: string[];
  other: string | null;
  note: string | null;
}

export const OTHER = 'X';

export const clientPageKey = (token: string) => ['client', token] as const;

export function useClientPage(token: string) {
  return useQuery({
    queryKey: clientPageKey(token),
    queryFn: ({ signal }) => clientApi(token).get<ClientPage>('', { signal }),
    refetchOnWindowFocus: false,
  });
}

/**
 * Saves one answer: a draft before the first send, sent at once after it (the backend decides).
 * The page the API answers replaces the cached one.
 */
export function useSaveAnswer(token: string) {
  const queryClient = useQueryClient();
  const preview = useClientPreview();
  return useCallback(
    async (number: number, body: AnswerBody) => {
      // The preview never writes: the client's draft stays as it was.
      if (preview) return queryClient.getQueryData<ClientPage>(clientPageKey(token));
      const page = await clientApi(token).put<ClientPage>(`/questions/${number}/answer`, body);
      queryClient.setQueryData(clientPageKey(token), page);
      return page;
    },
    [preview, queryClient, token],
  );
}

/** Sends every answered draft to the team (`POST /send`); the page the API answers replaces the cached one. */
export function useSendAnswers(token: string) {
  const queryClient = useQueryClient();
  const preview = useClientPreview();
  return useCallback(async () => {
    if (preview) return queryClient.getQueryData<ClientPage>(clientPageKey(token));
    const page = await clientApi(token).post<ClientPage>('/send');
    queryClient.setQueryData(clientPageKey(token), page);
    return page;
  }, [preview, queryClient, token]);
}

/** Reloads the page from the Hub (after `409 link_closed`, the page then shows "Answers closed"). */
export function useReloadPage(token: string) {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries({ queryKey: clientPageKey(token) }), [queryClient, token]);
}

/** Whether a choice counts as an answer: a letter, and an Other text when Other is chosen. */
export function isComplete(answer: Pick<AnswerBody, 'letters' | 'other'>): boolean {
  return answer.letters.length > 0 && (!answer.letters.includes(OTHER) || !!answer.other?.trim());
}
