import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import type { ChangePageData } from './api';
import { anna, CHANGE_URL, changePage, closedLink, openLink } from './testData';

function Location() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

function open(path = '/p/lumen-crm/changes/add-invoice-export', languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

type FetchMock = ReturnType<typeof mockFetch>;

function requests(fetchMock: FetchMock, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && String(input) === path);
}

function routes(page: ChangePageData = changePage()) {
  return {
    'GET /api/web/me': { body: anna },
    [`GET ${CHANGE_URL}?filter=all`]: { body: page },
    [`GET ${CHANGE_URL}?filter=unanswered`]: { body: changePage({}, 'unanswered') },
    [`GET ${CHANGE_URL}?filter=answered`]: { body: changePage({}, 'answered') },
  };
}

function questionCards() {
  return screen.getAllByRole('article', { name: /^Q\d+$/ });
}

function card(number: number) {
  return screen.getByRole('article', { name: `Q${number}` });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dev-change: summary and question cards', () => {
  it('shows the breadcrumb, the name, status, branch and the time since the last upload', async () => {
    mockFetch(routes());
    open();
    expect(await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Lumen CRM' })).toHaveAttribute('href', '/p/lumen-crm');
    expect(screen.getByText('feature/invoice-export')).toBeInTheDocument();
    expect(screen.getByText('Last upload from the repository — 5 minutes ago')).toBeInTheDocument();
  });

  // @scenario change-tracking :: Summary counts
  it('reads 11 total, 7 answered, 4 without an answer and 2 awaiting the client', async () => {
    mockFetch(routes());
    open();
    const summary = await screen.findByRole('list', { name: 'Summary' });
    const items = within(summary).getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toEqual(['Total questions11', 'Answered7', 'Without an answer4', 'Awaiting the client2']);
  });

  // @scenario change-tracking :: Client answer shown
  it('marks option C "client" and shows "C — CSV for 1C · sent 12 Dec, 15:10" with "Answered by client"', async () => {
    mockFetch(routes());
    open();
    await screen.findByRole('article', { name: 'Q1' });
    const q1 = card(1);
    expect(within(q1).getByText('Answered by client')).toBeInTheDocument();
    const optionC = within(q1).getByText('CSV for 1C', { selector: '.option__text' }).closest('li')!;
    expect(within(optionC).getByText('client')).toBeInTheDocument();
    expect(within(optionC).getByText('recommended')).toBeInTheDocument();
    const answer = within(q1).getByRole('region', { name: 'Client answer' });
    expect(answer).toHaveTextContent('C — CSV for 1C · sent 12 Dec, 15:10');
  });

  // @scenario change-tracking :: Client note shown
  it('shows the client note under the client answer', async () => {
    mockFetch(routes());
    open();
    await screen.findByRole('article', { name: 'Q5' });
    const answer = within(card(5)).getByRole('region', { name: 'Client answer' });
    expect(within(answer).getByText('Note: “If the invoice is paid, use the payment date rate”')).toBeInTheDocument();
  });

  // @scenario change-tracking :: Statuses of questions
  // @scenario change-tracking :: Drafts stay hidden
  it('shows "Awaiting confirmation", "Awaiting client", "Answer in repository" and "No answer"', async () => {
    mockFetch(routes());
    open();
    await screen.findByRole('article', { name: 'Q3' });
    expect(within(card(3)).getByText('Awaiting confirmation')).toBeInTheDocument();
    expect(within(card(7)).getByText('Awaiting client')).toBeInTheDocument();
    expect(within(card(8)).getByText('Answer in repository')).toBeInTheDocument();
    expect(within(card(9)).getByText('No answer')).toBeInTheDocument();
    // Q7 has no sent client answer: the card says it waits on its link and shows no answer.
    const q7answer = within(card(7)).getByRole('region', { name: 'Client answer' });
    expect(q7answer).toHaveTextContent('Awaiting · in link «Invoice export: details»');
    expect(within(card(8)).getByRole('region', { name: 'Repository answer' })).toHaveTextContent('A — 12 months');
  });
});

describe('dev-change: question filter', () => {
  // @scenario change-tracking :: Unanswered filter
  it('"Unanswered 4" shows only the 4 questions without any answer', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    await screen.findByRole('article', { name: 'Q1' });
    expect(questionCards()).toHaveLength(11);
    expect(screen.getByRole('button', { name: 'All 11' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Unanswered 4' }));

    await waitFor(() => expect(questionCards()).toHaveLength(4));
    expect(questionCards().map((a) => a.getAttribute('aria-label'))).toEqual(['Q7', 'Q9', 'Q10', 'Q11']);
    expect(requests(fetchMock, 'GET', `${CHANGE_URL}?filter=unanswered`)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Unanswered 4' })).toHaveAttribute('aria-pressed', 'true');
  });

  // @scenario change-tracking :: Answered filter
  it('"Answered 7" shows only the 7 answered questions', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    await screen.findByRole('article', { name: 'Q1' });

    await user.click(screen.getByRole('button', { name: 'Answered 7' }));

    await waitFor(() => expect(questionCards()).toHaveLength(7));
    expect(screen.queryByRole('article', { name: 'Q9' })).not.toBeInTheDocument();
  });
});

describe('dev-change: files', () => {
  // @scenario change-tracking :: File opened
  it('pressing "sources/Export mockup.pdf" opens the PDF in the viewer', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:pdf-1');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const fetchMock = mockFetch({
      ...routes(),
      'GET /api/web/projects/lumen-crm/changes/add-invoice-export/files/sources/Export%20mockup.pdf': { body: '%PDF' },
    });
    open();
    const files = await screen.findByRole('region', { name: 'Change files' });

    await user.click(within(files).getByRole('button', { name: /sources\/Export mockup\.pdf/ }));

    const viewer = await screen.findByRole('dialog', { name: 'sources/Export mockup.pdf' });
    const frame = await within(viewer).findByTitle('sources/Export mockup.pdf');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', 'blob:pdf-1');
    expect(
      requests(fetchMock, 'GET', '/api/web/projects/lumen-crm/changes/add-invoice-export/files/sources/Export%20mockup.pdf'),
    ).toHaveLength(1);
    expect(createObjectURL.mock.calls[0][0].type).toBe('application/pdf');
  });

  // @scenario change-tracking :: File shown on a link
  it('says on "sources/Roles.md" that it is shown to the client in link «Invoice export: details»', async () => {
    mockFetch(routes());
    open();
    const files = await screen.findByRole('region', { name: 'Change files' });
    const roles = within(files).getByText('sources/Roles.md').closest('li')!;
    expect(within(roles).getByText('Shown to the client in link «Invoice export: details»')).toBeInTheDocument();
    const proposal = within(files).getByText('proposal.md').closest('li')!;
    expect(proposal).toHaveTextContent('Markdown · 4 KB · service');
  });

  // @scenario change-tracking :: File not uploaded yet
  it('lists a file without contents as "Not uploaded" and pressing it opens nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    const files = await screen.findByRole('region', { name: 'Change files' });
    const row = within(files).getByText('sources/ui/Invoice sample.png').closest('li')!;
    expect(within(row).getByText('Not uploaded')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(row).getByText('sources/ui/Invoice sample.png'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/files/'))).toBe(false);
  });
});

describe('dev-change: links panel', () => {
  it('shows each link with status, "Sent N of M", the open-until date, the last send and attachments', async () => {
    mockFetch(routes());
    open();
    const panel = await screen.findByRole('region', { name: 'Client links' });
    const link = within(panel).getByRole('article', { name: 'Invoice export: details' });
    expect(within(link).getByText('Open')).toBeInTheDocument();
    expect(within(link).getByText('Sent 5 of 7')).toBeInTheDocument();
    expect(within(link).getByText('until 19 Dec')).toBeInTheDocument();
    expect(within(link).getByText('Last client send — 12 Dec, 15:10 · attachments: 3')).toBeInTheDocument();
    const closed = within(panel).getByRole('article', { name: 'Questions draft' });
    expect(within(closed).getByText('Closed')).toBeInTheDocument();
    expect(within(closed).queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
  });

  // @scenario change-tracking :: Copy link address
  it('"Copy" puts the full address on the clipboard and shows "Copied"', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    const panel = await screen.findByRole('region', { name: 'Client links' });

    await user.click(within(panel).getByRole('button', { name: 'Copy' }));

    expect(await navigator.clipboard.readText()).toBe(openLink.url);
    expect(within(panel).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  // @scenario change-tracking :: Open as client
  it('"Open as client" opens the read-only preview of the link page in a new tab, sending nothing', async () => {
    const fetchMock = mockFetch(routes());
    open();
    const panel = await screen.findByRole('region', { name: 'Client links' });
    const preview = within(panel).getByRole('link', { name: 'Open as client' });
    expect(preview).toHaveAttribute('href', `${openLink.url}?preview=1`);
    expect(preview).toHaveAttribute('target', '_blank');
    expect(preview).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(fetchMock.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
  });

  // @scenario change-tracking :: Create link from the change page
  it('"Create link for client" and "+" open the new link form of this change', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ });
    expect(screen.getByRole('link', { name: 'Create link for client' })).toHaveAttribute(
      'href',
      '/p/lumen-crm/changes/add-invoice-export/links/new',
    );

    await user.click(screen.getByRole('link', { name: 'Add link' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/p/lumen-crm/changes/add-invoice-export/links/new');
  });

  // @scenario change-tracking :: First upload into an archived project
  // @scenario client-links :: No link on an archived change
  it('offers no "Create link for client" when links cannot be created', async () => {
    const page = changePage();
    mockFetch(routes({ ...page, change: { ...page.change, status: 'archived', archived: true, canCreateLinks: false } }));
    open();
    await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ });
    expect(screen.queryByRole('link', { name: 'Create link for client' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add link' })).not.toBeInTheDocument();
  });

  // @scenario client-links :: Colleague closes a link
  it('"Close link…" closes the link after the confirmation and shows it "Closed"', async () => {
    const user = userEvent.setup();
    let closed = false;
    const page = () =>
      closed
        ? changePage({ links: [{ ...openLink, status: 'closed', closeReason: 'manual', closedAt: new Date().toISOString() }, closedLink] })
        : changePage();
    const fetchMock = mockFetch({
      ...routes(),
      [`GET ${CHANGE_URL}?filter=all`]: () => ({ body: page() }),
      'POST /api/web/links/l1/close': () => {
        closed = true;
        return { body: { link: { ...openLink, status: 'closed' } } };
      },
    });
    open();
    const panel = await screen.findByRole('region', { name: 'Client links' });

    await user.click(within(panel).getByRole('button', { name: 'Close link…' }));
    const dialog = screen.getByRole('dialog', { name: 'Close link «Invoice export: details»?' });
    await user.click(within(dialog).getByRole('button', { name: 'Close link' }));

    const link = within(panel).getByRole('article', { name: 'Invoice export: details' });
    expect(await within(link).findByText('Closed')).toBeInTheDocument();
    const posts = requests(fetchMock, 'POST', '/api/web/links/l1/close');
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0][1]?.body))).toEqual({ confirm: true });
  });

  // @scenario client-links :: Close cancelled
  it('cancelling the confirmation leaves the link open', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    const panel = await screen.findByRole('region', { name: 'Client links' });

    await user.click(within(panel).getByRole('button', { name: 'Close link…' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(within(panel).getByRole('article', { name: 'Invoice export: details' })).getByText('Open')).toBeInTheDocument();
    expect(requests(fetchMock, 'POST', '/api/web/links/l1/close')).toHaveLength(0);
  });
});
