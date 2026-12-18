import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';

const anna = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev', role: 'developer' };
const TOKEN = 'hub_live_9b1f2c3d4e5f6a7b8c9d0e1f3f9a';

const shopApp = {
  id: '7',
  name: 'Shop App',
  slug: 'shop-app',
  archived: false,
  archivedAt: null,
  createdAt: '2026-12-17T10:00:00+00:00',
  activeChanges: 0,
  unanswered: 0,
  lastUploadAt: null,
  owner: { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' },
  members: [],
  token: { masked: '…3f9a', last4: '3f9a' },
  canManageMembers: true,
  canCreateLinks: true,
};

const created = {
  project: shopApp,
  token: TOKEN,
  hubUrl: 'https://hub.lumen.dev',
  connect: ['export SDD_HUB_URL=https://hub.lumen.dev', `export SDD_HUB_TOKEN=${TOKEN}`],
};

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = '/projects/new', languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

function posts(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.filter(([input, init]) => init?.method === 'POST' && String(input) === '/api/web/projects');
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('new project form', () => {
  it('shows the form with the name field, "Create project" and "Cancel"', () => {
    mockFetch({ 'GET /api/web/me': { body: anna } });
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'New project' })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects');
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'For example, Lumen CRM');
    expect(screen.getByRole('button', { name: 'Create project' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cancel' })).toBeInTheDocument();
  });

  // @scenario projects :: Project created by a developer
  // @scenario projects :: Token revealed after creation
  it('creates "Shop App" and then shows the full token, "Copy" and the kit connection lines', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'POST /api/web/projects': { status: 201, body: created },
    });
    open();

    await user.type(screen.getByLabelText('Name'), 'Shop App');
    await user.click(screen.getByRole('button', { name: 'Create project' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Project “Shop App” created' })).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(1);
    expect(JSON.parse(String(posts(fetchMock)[0][1]?.body))).toEqual({ name: 'Shop App' });

    expect(screen.getByTestId('full-token')).toHaveTextContent(TOKEN);
    const connect = screen.getByTestId('kit-connect');
    expect(connect.textContent).toBe(`export SDD_HUB_URL=https://hub.lumen.dev\nexport SDD_HUB_TOKEN=${TOKEN}`);
    expect(screen.getByText('Copy the token now: it is shown only this once.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await navigator.clipboard.readText()).toBe(TOKEN);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Go to project' })).toHaveAttribute('href', '/p/shop-app');
  });

  // @scenario projects :: Token masked afterwards
  it('never shows the full token again after leaving the reveal page', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: anna },
      'POST /api/web/projects': { status: 201, body: created },
      'GET /api/web/projects/shop-app': { body: { project: shopApp } },
      'GET /api/web/projects': { body: { projects: [shopApp] } },
    });
    open();
    await user.type(screen.getByLabelText('Name'), 'Shop App');
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    await screen.findByTestId('full-token');

    await user.click(screen.getByRole('link', { name: 'Go to project' }));
    await screen.findByRole('heading', { level: 1, name: 'Shop App' });
    await user.click(screen.getByRole('link', { name: 'Settings' }));

    expect(await screen.findByText('…3f9a')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(TOKEN);

    // back to the form address: a fresh form, no token
    await user.click(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('link', { name: 'Projects' }));
    await user.click(await screen.findByRole('link', { name: 'New project' }));
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(document.body.textContent).not.toContain(TOKEN);
  });

  // @scenario projects :: Empty name refused
  it('shows "Enter a project name" for an empty name and creates nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': { body: anna } });
    open();

    await user.type(screen.getByLabelText('Name'), '   ');
    await user.click(screen.getByRole('button', { name: 'Create project' }));

    expect(await screen.findByText('Enter a project name')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(expect.stringContaining('Enter a project name'));
    expect(posts(fetchMock)).toHaveLength(0);
    expect(screen.getByTestId('location')).toHaveTextContent('/projects/new');
  });

  it('shows the name error the server returns', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: anna },
      'POST /api/web/projects': { status: 422, body: { error: { code: 'invalid', message: 'Enter a project name', field: 'name' } } },
    });
    open();
    await user.type(screen.getByLabelText('Name'), 'x');
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    expect(await screen.findByText('Enter a project name')).toBeInTheDocument();
    expect(screen.queryByTestId('full-token')).not.toBeInTheDocument();
  });

  it('limits the name to 100 characters', () => {
    mockFetch({ 'GET /api/web/me': { body: anna } });
    open();
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '100');
  });

  // @scenario projects :: Cancel creating a project
  it('"Cancel" opens "My projects" and creates nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [] } } });
    open();

    await user.type(screen.getByLabelText('Name'), 'Shop App');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it('shows the form in Russian per the mockup', () => {
    mockFetch({ 'GET /api/web/me': { body: anna } });
    open('/projects/new', ['ru']);
    expect(screen.getByRole('heading', { level: 1, name: 'Новый проект' })).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveAttribute('placeholder', 'Например, Lumen CRM');
    expect(screen.getByRole('button', { name: 'Создать проект' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Отмена' })).toBeInTheDocument();
  });
});
