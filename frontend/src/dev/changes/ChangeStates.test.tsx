import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import type { ChangePageData } from './api';
import { anna, CHANGE_URL, changePage, closedLink, openLink, question } from './testData';

function open(languages: string[] = ['en']) {
  return renderWithProviders(<AppRoutes />, { path: '/p/lumen-crm/changes/add-invoice-export', languages });
}

function routes(page: ChangePageData) {
  return { 'GET /api/web/me': { body: anna }, [`GET ${CHANGE_URL}?filter=all`]: { body: page } };
}

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function uploadedAgo(ms: number, staleUploadDays: number | null): ChangePageData {
  const page = changePage();
  return {
    ...page,
    change: { ...page.change, lastUploadAt: new Date(Date.now() - ms).toISOString() },
    states: { ...page.states, staleUploadDays },
  };
}

describe('dev-states of a change', () => {
  // @scenario change-tracking :: Stale upload warning
  it('warns "Last upload from the repository — 3 days ago" and that the client answers are already in the Hub', async () => {
    mockFetch(routes(uploadedAgo(3 * DAY, 3)));
    open();
    const warning = await screen.findByRole('status', { name: 'Last upload from the repository — 3 days ago' });
    expect(warning).toHaveTextContent('The client answers are already in the Hub');
  });

  it('warns in Russian with the plural of days', async () => {
    mockFetch(routes(uploadedAgo(3 * DAY, 3)));
    open(['ru']);
    expect(await screen.findByRole('status', { name: 'Последняя загрузка из репозитория — 3 дня назад' })).toBeInTheDocument();
  });

  // @scenario change-tracking :: No warning for a recent upload
  it('shows no upload warning for an upload 2 days and 23 hours ago', async () => {
    mockFetch(routes(uploadedAgo(3 * DAY - 60 * 60 * 1000, null)));
    open();
    await screen.findByRole('article', { name: 'Q1' });
    expect(screen.queryByRole('status', { name: /Last upload from the repository/ })).not.toBeInTheDocument();
  });

  // @scenario change-tracking :: No questions yet
  it('shows "No questions yet" for a change uploaded without questions', async () => {
    const page = changePage();
    mockFetch(
      routes({
        ...page,
        counters: { total: 0, answered: 0, unanswered: 0, awaitingClient: 0 },
        filters: { all: 0, unanswered: 0, answered: 0 },
        questions: [],
        states: { staleUploadDays: null, noQuestions: true, allAnswered: false },
        links: [],
      }),
    );
    open();
    expect(await screen.findByRole('heading', { name: 'No questions yet' })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  // @scenario change-tracking :: All questions answered
  it('shows "All 11 questions answered" and "Close link" closes the open links of the change', async () => {
    const user = userEvent.setup();
    const answered = Array.from({ length: 11 }, (_, i) =>
      question(i + 1, { status: 'answered_by_client', answered: true }),
    );
    const second = { ...openLink, id: 'l2', name: 'Logo and export size', questions: [9, 10, 11] };
    let closedIds: string[] = [];
    const page = (): ChangePageData => {
      const base = changePage();
      const links = [openLink, second].map((l) =>
        closedIds.includes(l.id) ? { ...l, status: 'closed' as const, closeReason: 'manual' } : l,
      );
      return {
        ...base,
        counters: { total: 11, answered: 11, unanswered: 0, awaitingClient: 0 },
        filters: { all: 11, unanswered: 0, answered: 11 },
        questions: answered,
        states: { staleUploadDays: null, noQuestions: false, allAnswered: closedIds.length < 2 },
        links: [...links, closedLink],
      };
    };
    const close = (id: string) => () => {
      closedIds = [...closedIds, id];
      return { body: { link: { ...openLink, id, status: 'closed' } } };
    };
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      [`GET ${CHANGE_URL}?filter=all`]: () => ({ body: page() }),
      'POST /api/web/links/l1/close': close('l1'),
      'POST /api/web/links/l2/close': close('l2'),
    });
    open();

    const state = await screen.findByRole('region', { name: 'All 11 questions answered' });
    await user.click(within(state).getByRole('button', { name: 'Close link' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close link' }));

    await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'All 11 questions answered' })).not.toBeInTheDocument());
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([input]) => String(input));
    expect(posts.sort()).toEqual(['/api/web/links/l1/close', '/api/web/links/l2/close']);
    const panel = screen.getByRole('region', { name: 'Client links' });
    expect(within(panel).queryByText('Open')).not.toBeInTheDocument();
  });
});
