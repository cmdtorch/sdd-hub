import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { mockFetch } from '../test/mockFetch';
import { renderWithProviders } from '../test/renderApp';
import { TOKEN, closeLink, makeLink, pageOf, question, sendAnswers, serveLink, type FakeLink } from './testData';

function open(path = `/l/${TOKEN}`, languages: string[] = ['en']) {
  return renderWithProviders(<AppRoutes />, { path, languages });
}

/** 5 of 7 sent (1, 2, 3, 4, 5); question 6 has a draft that was never sent. */
function fiveSent(): FakeLink {
  const link = makeLink();
  sendAnswers(link, { 1: ['C'], 2: ['A', 'B'], 3: ['C'], 4: ['B'], 5: ['A'] });
  question(link, 6).draft = { letters: ['A'], other: null, note: null };
  return link;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client loading and load error', () => {
  // @scenario client-answering :: Loading
  it('shows the placeholder and "Loading the questions…" while the questions load', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    const { container } = open();

    expect(await screen.findByRole('status')).toHaveTextContent('Loading the questions…');
    expect(container.querySelector('.client-skeleton')).not.toBeNull();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  // @scenario client-answering :: Load error and retry
  it('shows "Could not load the questions", that the draft is kept on the Hub, and loads on "Try again"', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    let fail = true;
    mockFetch({
      [`GET /api/client/${TOKEN}`]: () => (fail ? { status: 503, body: { error: { code: 'unavailable', message: 'down' } } } : { body: pageOf(link) }),
    });
    open();

    expect(await screen.findByRole('heading', { name: 'Could not load the questions' })).toBeInTheDocument();
    expect(screen.getByText(/Your draft answers are kept on the Hub/)).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
  });

  it('writes the load error in Russian', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    open(`/l/${TOKEN}`, ['ru']);

    expect(await screen.findByRole('heading', { name: 'Не получилось загрузить вопросы' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Попробовать снова' })).toBeInTheDocument();
  });
});

describe('answers closed', () => {
  // @scenario client-answering :: Closed by a developer
  it('names who closed the link, when, and how many answers were sent', async () => {
    const link = fiveSent();
    closeLink(link, 'manual', '2026-12-18T09:00:00+00:00', 'Anna Petrova');
    serveLink(link);
    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'Answers closed' })).toBeInTheDocument();
    expect(screen.getByText('Anna Petrova closed the link «Invoice export: details» on 18 December.')).toBeInTheDocument();
    expect(screen.getByText('Answers sent: 5 of 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View my answers' })).toBeInTheDocument();
  });

  it('writes the closed page in Russian', async () => {
    const link = fiveSent();
    closeLink(link, 'manual', '2026-12-18T09:00:00+00:00', 'Anna Petrova');
    serveLink(link);
    open(`/l/${TOKEN}`, ['ru']);

    expect(await screen.findByRole('heading', { level: 1, name: 'Приём ответов закрыт' })).toBeInTheDocument();
    expect(screen.getByText('Отправлено ответов: 5 из 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Посмотреть мои ответы' })).toBeInTheDocument();
  });

  // @scenario client-answering :: Closed for the coding stage
  it('says the team has started building', async () => {
    const link = fiveSent();
    closeLink(link, 'coding');
    serveLink(link);
    open();

    expect(await screen.findByText('The team has started building, so the answers can no longer be changed.')).toBeInTheDocument();
    expect(screen.getByText('«Invoice export: details» · 18 December')).toBeInTheDocument();
  });

  // @scenario client-answering :: Closed after expiry
  it('says the link expired on 19 December', async () => {
    const link = fiveSent();
    closeLink(link, 'expired', '2026-12-19T12:00:00+00:00');
    serveLink(link);
    open();

    expect(await screen.findByText('The link «Invoice export: details» expired on 19 December.')).toBeInTheDocument();
  });

  // @scenario client-answering :: Closed after the change was archived
  it('says the team finished this work', async () => {
    const link = fiveSent();
    closeLink(link, 'archived');
    serveLink(link);
    open();

    expect(await screen.findByText('The team finished this work and closed the link.')).toBeInTheDocument();
  });

  // @scenario client-answering :: Closed after the project was archived
  it('says the project was archived', async () => {
    const link = fiveSent();
    closeLink(link, 'project archived');
    serveLink(link);
    open();

    expect(await screen.findByText('The project was archived and the link closed.')).toBeInTheDocument();
  });

  it('shows "Answers closed" on every client address of a closed link', async () => {
    const link = fiveSent();
    closeLink(link, 'expired', '2026-12-19T12:00:00+00:00');
    serveLink(link);
    open(`/l/${TOKEN}/q/1`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Answers closed' })).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  // @scenario client-answering :: View answers read-only
  // @scenario client-answering :: Unsent drafts stay unsent
  it('"View my answers" lists the 5 sent answers read-only, without the unsent draft of question 6', async () => {
    const user = userEvent.setup();
    const link = fiveSent();
    closeLink(link, 'manual', '2026-12-18T09:00:00+00:00', 'Anna Petrova');
    const { puts, sends, fetchMock } = serveLink(link);
    open();

    await user.click(await screen.findByRole('button', { name: 'View my answers' }));

    const list = screen.getByRole('list', { name: 'My answers' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent('In which format does your accounting want the invoice export?');
    expect(items[0]).toHaveTextContent('C. CSV');
    expect(items[1]).toHaveTextContent('A. Account owner; B. Accountant');
    expect(list).not.toHaveTextContent('Who checks the export before it is sent?');
    // Nothing can change them: no option, field, link or button in the list, and no other button on the page.
    expect(within(list).queryAllByRole('link')).toHaveLength(0);
    expect(within(list).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Send/ })).not.toBeInTheDocument();
    expect(puts).toHaveLength(0);
    expect(sends).toHaveLength(0);
    expect(fetchMock.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
  });

  // @scenario client-answering :: Link closes while the client answers
  it('shows "Answers closed" when the link closed while a card was open, and saves nothing', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    const { puts } = serveLink(link);
    open(`/l/${TOKEN}/q/1`);

    const csv = await screen.findByRole('radio', { name: /CSV/ });
    closeLink(link, 'manual', '2026-12-18T09:00:00+00:00', 'Anna Petrova');
    await user.click(csv);

    expect(await screen.findByRole('heading', { level: 1, name: 'Answers closed' })).toBeInTheDocument();
    expect(puts).toHaveLength(1);
    expect(question(link, 1).draft).toBeNull();
    expect(question(link, 1).sent).toBeNull();
  });
});
