import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';

const ACCESS_DENIED = 'You have no access to the Hub. Ask an administrator to invite you.';
const LINK_EXPIRED = 'This sign-in link has expired or was already used';

const signedOut = { status: 401, body: { error: { code: 'unauthorized', message: 'Sign in to continue' } } };
const igor = { id: 'u2', name: 'Igor Volkov', email: 'igor@lumen.dev', role: 'developer' };
const oleg = { id: 'u0', name: 'Oleg Smirnov', email: 'oleg@lumen.dev', role: 'admin' };

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path: string, languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

function bodyOf(fetchMock: ReturnType<typeof mockFetch>, call: string) {
  const found = fetchMock.mock.calls.find(
    ([input, init]) => `${(init?.method ?? 'GET').toUpperCase()} ${String(input)}` === call,
  );
  return found ? JSON.parse(String(found[1]?.body)) : undefined;
}

function calls(fetchMock: ReturnType<typeof mockFetch>, call: string) {
  return fetchMock.mock.calls.filter(([input, init]) => `${(init?.method ?? 'GET').toUpperCase()} ${String(input)}` === call)
    .length;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sign-in page', () => {
  // @scenario developer-access :: Invited user signs in with GitHub
  it('offers "Sign in with GitHub" that starts the GitHub sign-in of the Hub', async () => {
    mockFetch({ 'GET /api/web/me': signedOut });
    open('/login');

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Hub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in with GitHub' })).toHaveAttribute('href', '/api/web/auth/github');
  });

  // @scenario developer-access :: Email link requested
  it('sends the sign-in link and shows that it went to igor@lumen.dev', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': signedOut,
      'POST /api/web/auth/email': { body: { email: 'igor@lumen.dev' } },
    });
    open('/login');

    await user.type(screen.getByLabelText('Work email'), 'igor@lumen.dev');
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('We sent a sign-in link to igor@lumen.dev. It is valid for 24 hours.');
    expect(bodyOf(fetchMock, 'POST /api/web/auth/email')).toEqual({ email: 'igor@lumen.dev', language: 'en' });
    expect(calls(fetchMock, 'POST /api/web/auth/email')).toBe(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks for an email before sending and sends nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': signedOut });
    open('/login');

    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(calls(fetchMock, 'POST /api/web/auth/email')).toBe(0);
  });

  // @scenario developer-access :: Email link for an unknown address
  it('shows the access-denied message when the address is not a Hub user', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': signedOut,
      'POST /api/web/auth/email': { status: 403, body: { error: { code: 'access_denied', message: ACCESS_DENIED } } },
    });
    open('/login');

    await user.type(screen.getByLabelText('Work email'), 'stranger@mail.com');
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(ACCESS_DENIED);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toHaveValue('stranger@mail.com');
  });

  // @scenario developer-access :: GitHub account without a known email
  // @scenario developer-access :: Uninvited GitHub user refused
  it('shows the access-denied message when GitHub sends the user back with error=access_denied', async () => {
    mockFetch({ 'GET /api/web/me': signedOut });
    open('/login?error=access_denied');

    expect(await screen.findByRole('alert')).toHaveTextContent(ACCESS_DENIED);
    expect(screen.getByRole('link', { name: 'Sign in with GitHub' })).toBeInTheDocument();
  });

  it('shows the sign-in page in Russian per the mockup', async () => {
    mockFetch({ 'GET /api/web/me': signedOut });
    open('/login?error=access_denied', ['ru']);

    expect(screen.getByRole('heading', { level: 1, name: 'Вход в Hub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Продолжить через GitHub' })).toBeInTheDocument();
    expect(screen.getByLabelText('Рабочая почта')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Получить ссылку для входа' })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'У вас нет доступа к Hub. Попросите администратора пригласить вас.',
    );
  });

  it('sends a signed-in user to "My projects"', async () => {
    mockFetch({ 'GET /api/web/me': { body: igor }, 'GET /api/web/projects': { body: { projects: [] } } });
    open('/login');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/projects'));
  });
});

describe('sign-in link page', () => {
  // @scenario developer-access :: Email link signs in once
  // @scenario developer-access :: Invitation letter signs in
  it('signs in with the token of the letter and lands on "My projects"', async () => {
    let signedIn = false;
    const fetchMock = mockFetch({
      'GET /api/web/me': () => (signedIn ? { body: igor } : signedOut),
      'POST /api/web/auth/email/consume': () => {
        signedIn = true;
        return { body: { ...igor, redirect: '/projects' } };
      },
      'GET /api/web/projects': { body: { projects: [] } },
    });
    open('/login/link?token=abc123');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects$/));
    expect(bodyOf(fetchMock, 'POST /api/web/auth/email/consume')).toEqual({ token: 'abc123' });
    expect(calls(fetchMock, 'POST /api/web/auth/email/consume')).toBe(1);
    // the session cookie is read before the first POST, so the CSRF cookie exists
    const first = fetchMock.mock.calls.findIndex(([input]) => String(input) === '/api/web/me');
    const post = fetchMock.mock.calls.findIndex(([input]) => String(input) === '/api/web/auth/email/consume');
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(post);
    const header = screen.getByRole('banner');
    expect(await within(header).findByText('Igor Volkov')).toBeInTheDocument();
  });

  // @scenario developer-access :: Email link signs in once
  // @scenario developer-access :: Email link expired
  // @scenario developer-access :: Expired invitation
  it('shows the link-expired message on the sign-in page and does not sign in', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': signedOut,
      'POST /api/web/auth/email/consume': { status: 400, body: { error: { code: 'link_expired', message: LINK_EXPIRED } } },
      'POST /api/web/auth/email': { body: { email: 'maria@lumen.dev' } },
    });
    open('/login/link?token=used-token');

    expect(await screen.findByRole('alert')).toHaveTextContent(LINK_EXPIRED);
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Hub' })).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();

    // a new email link can still be asked for
    await user.type(screen.getByLabelText('Work email'), 'maria@lumen.dev');
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('We sent a sign-in link to maria@lumen.dev.');
    expect(calls(fetchMock, 'POST /api/web/auth/email')).toBe(1);
  });

  // @scenario developer-access :: Closed user is signed out
  it('shows the access-denied message when the user of the link may not sign in', async () => {
    mockFetch({
      'GET /api/web/me': signedOut,
      'POST /api/web/auth/email/consume': { status: 403, body: { error: { code: 'access_denied', message: ACCESS_DENIED } } },
    });
    open('/login/link?token=closed-user');

    expect(await screen.findByRole('alert')).toHaveTextContent(ACCESS_DENIED);
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('treats a link without a token as expired and posts nothing', async () => {
    const fetchMock = mockFetch({ 'GET /api/web/me': signedOut });
    open('/login/link');

    expect(await screen.findByRole('alert')).toHaveTextContent(LINK_EXPIRED);
    expect(calls(fetchMock, 'POST /api/web/auth/email/consume')).toBe(0);
  });

  // @scenario developer-access :: Configured administrator signs in on an empty Hub
  it('signs in the configured administrator, who sees the "Administration" section', async () => {
    let signedIn = false;
    mockFetch({
      'GET /api/web/me': () => (signedIn ? { body: oleg } : signedOut),
      'POST /api/web/auth/email/consume': () => {
        signedIn = true;
        return { body: { ...oleg, redirect: '/projects' } };
      },
      'GET /api/web/projects': { body: { projects: [] } },
    });
    open('/login/link?token=oleg-token');

    const header = await screen.findByRole('banner');
    expect(await within(header).findByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/admin/users');
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects$/);
  });
});

describe('pages that need a session', () => {
  // @scenario developer-access :: Not signed in
  // @scenario developer-access :: Closed user is signed out
  it('shows the sign-in page when a project page is opened without a session', async () => {
    mockFetch({
      'GET /api/web/me': signedOut,
      'GET /api/web/projects/lumen-crm': signedOut,
    });
    open('/p/lumen-crm/settings');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in to Hub' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/login$/);
    expect(screen.queryByText('Lumen CRM')).not.toBeInTheDocument();
  });
});
