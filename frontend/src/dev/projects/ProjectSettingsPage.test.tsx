import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';

const anna = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev', role: 'developer' };
const igor = { id: 'u2', name: 'Igor Volkov', email: 'igor@lumen.dev' };
const NEW_TOKEN = 'hub_live_new0000000000000000000000c0de';

const lumen = {
  id: '1',
  name: 'Lumen CRM',
  slug: 'lumen-crm',
  archived: false,
  archivedAt: null,
  createdAt: '2026-12-02T10:00:00+00:00',
  activeChanges: 3,
  unanswered: 4,
  lastUploadAt: null,
  owner: { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' },
  members: [] as Array<{ id: string; name: string; email: string }>,
  token: { masked: '…3f9a', last4: '3f9a' },
  canManageMembers: true,
  canCreateLinks: true,
};

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = '/p/lumen-crm/settings', languages: string[] = ['en']) {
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

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('project settings: token', () => {
  // @scenario projects :: Settings tab
  it('opens the settings with the masked token, "Reissue token" and "Archive project" from the "Settings" tab', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects/lumen-crm': { body: { project: lumen } } });
    open('/p/lumen-crm');

    await screen.findByRole('heading', { level: 1, name: 'Lumen CRM' });
    await user.click(screen.getByRole('link', { name: 'Settings' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/p/lumen-crm/settings');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByText('…3f9a')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reissue token' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive project' })).toBeInTheDocument();
  });

  // @scenario projects :: Breadcrumb to projects
  it('"Projects" in the breadcrumb opens "My projects"', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
      'GET /api/web/projects': { body: { projects: [lumen] } },
    });
    open();
    const breadcrumb = await screen.findByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Lumen CRM')).toBeInTheDocument();
    expect(within(breadcrumb).getByRole('link', { name: 'Hub' })).toHaveAttribute('href', '/projects');

    await user.click(within(breadcrumb).getByRole('link', { name: 'Projects' }));

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  });

  // @scenario projects :: Token masked afterwards
  it('shows the token as "…" and its last 4 characters with the connection lines holding a placeholder', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects/lumen-crm': { body: { project: lumen } } });
    open();
    expect(await screen.findByText('…3f9a')).toBeInTheDocument();
    expect(screen.getByTestId('kit-connect').textContent).toBe(
      `export SDD_HUB_URL=${window.location.origin}\nexport SDD_HUB_TOKEN=<token>`,
    );
    expect(screen.queryByTestId('full-token')).not.toBeInTheDocument();
    expect(screen.getByText('The full token is shown only once — when it is issued.')).toBeInTheDocument();
  });

  // @scenario projects :: Token reissued
  it('reissues the token after the confirmation and shows the new full token once', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
      'POST /api/web/projects/lumen-crm/token/reissue': {
        body: {
          project: { ...lumen, token: { masked: '…c0de', last4: 'c0de' } },
          token: NEW_TOKEN,
          hubUrl: 'https://hub.lumen.dev',
          connect: ['export SDD_HUB_URL=https://hub.lumen.dev', `export SDD_HUB_TOKEN=${NEW_TOKEN}`],
        },
      },
    });
    open();
    await user.click(await screen.findByRole('button', { name: 'Reissue token' }));

    const dialog = screen.getByRole('dialog', { name: 'Reissue the token?' });
    expect(requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/token/reissue')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Reissue' }));

    expect(await screen.findByTestId('full-token')).toHaveTextContent(NEW_TOKEN);
    expect(screen.getByRole('heading', { name: 'New token issued' })).toBeInTheDocument();
    expect(screen.getByTestId('kit-connect').textContent).toBe(
      `export SDD_HUB_URL=https://hub.lumen.dev\nexport SDD_HUB_TOKEN=${NEW_TOKEN}`,
    );
    const sent = requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/token/reissue');
    expect(sent).toHaveLength(1);
    expect(JSON.parse(String(sent[0][1]?.body))).toEqual({ confirm: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // once: closing the reveal leaves only the masked new token
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByTestId('full-token')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain(NEW_TOKEN);
    expect(screen.getByText('…c0de')).toBeInTheDocument();
  });

  // @scenario projects :: Reissue cancelled
  it('sends nothing when the reissue confirmation is cancelled', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects/lumen-crm': { body: { project: lumen } } });
    open();
    await user.click(await screen.findByRole('button', { name: 'Reissue token' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/token/reissue')).toHaveLength(0);
    expect(screen.getByText('…3f9a')).toBeInTheDocument();
  });
});

describe('project settings: archive', () => {
  // @scenario projects :: Project archived
  it('archives the project after the confirmation', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
      'POST /api/web/projects/lumen-crm/archive': {
        body: { project: { ...lumen, archived: true, archivedAt: '2026-12-17T10:00:00+00:00', canCreateLinks: false } },
      },
    });
    open();
    await user.click(await screen.findByRole('button', { name: 'Archive project' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive the project?' });
    await user.click(within(dialog).getByRole('button', { name: 'Archive' }));

    expect(
      await screen.findByText('The project is archived. Its links are closed and new links cannot be created.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive project' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0);
    const sent = requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/archive');
    expect(sent).toHaveLength(1);
    expect(JSON.parse(String(sent[0][1]?.body))).toEqual({ confirm: true });
  });

  // @scenario projects :: Archive cancelled
  it('keeps the project as it was when the archive confirmation is cancelled', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects/lumen-crm': { body: { project: lumen } } });
    open();
    await user.click(await screen.findByRole('button', { name: 'Archive project' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/archive')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Archive project' })).toBeInTheDocument();
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
  });
});

describe('project settings: members', () => {
  // @scenario projects :: Owner adds a member
  it('lets the owner find Igor and add him; the list then shows Igor with "Remove"', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
      'GET /api/web/projects/lumen-crm/member-candidates?q=igor': { body: { users: [igor] } },
      'POST /api/web/projects/lumen-crm/members': { body: { project: { ...lumen, members: [igor] } } },
    });
    open();
    const members = await screen.findByRole('region', { name: 'Members' });
    expect(within(members).getByText('No members yet.')).toBeInTheDocument();
    expect(within(members).getByText('Anna Petrova')).toBeInTheDocument();

    await user.type(within(members).getByRole('searchbox', { name: 'Add member' }), 'igor');
    const option = await within(members).findByRole('button', { name: 'Add Igor Volkov (igor@lumen.dev)' });
    await user.click(option);

    const list = await within(members).findByRole('list', { name: 'Members' });
    const item = within(list).getByRole('listitem');
    expect(item).toHaveTextContent('Igor Volkov');
    expect(item).toHaveTextContent('igor@lumen.dev');
    expect(within(item).getByRole('button', { name: 'Remove Igor Volkov' })).toBeInTheDocument();
    const sent = requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/members');
    expect(sent).toHaveLength(1);
    expect(JSON.parse(String(sent[0][1]?.body))).toEqual({ userId: 'u2' });
    expect(within(members).getByRole('searchbox', { name: 'Add member' })).toHaveValue('');
  });

  // @scenario projects :: Owner removes a member
  it('lets the owner remove Igor', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: { ...lumen, members: [igor] } } },
      'DELETE /api/web/projects/lumen-crm/members/u2': { body: { project: lumen } },
    });
    open();
    const members = await screen.findByRole('region', { name: 'Members' });
    await user.click(await within(members).findByRole('button', { name: 'Remove Igor Volkov' }));

    expect(await within(members).findByText('No members yet.')).toBeInTheDocument();
    expect(within(members).queryByText('Igor Volkov')).not.toBeInTheDocument();
    expect(requests(fetchMock, 'DELETE', '/api/web/projects/lumen-crm/members/u2')).toHaveLength(1);
  });

  // @scenario projects :: Only existing users can be added
  it('offers no user for "new@mail.com", who is not a Hub user, and adds nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
      'GET /api/web/projects/lumen-crm/member-candidates?q=new%40mail.com': { body: { users: [] } },
    });
    open();
    const members = await screen.findByRole('region', { name: 'Members' });
    await user.type(within(members).getByRole('searchbox', { name: 'Add member' }), 'new@mail.com');

    expect(await within(members).findByText('No Hub user found.')).toBeInTheDocument();
    expect(within(members).queryByRole('button', { name: /^Add / })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(requests(fetchMock, 'POST', '/api/web/projects/lumen-crm/members')).toHaveLength(0);
  });

  // @scenario projects :: Member cannot change the members
  it('lists the members without "Add member" and "Remove" for a member who is not the owner', async () => {
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: { ...igor, role: 'developer' } },
      'GET /api/web/projects/lumen-crm': {
        body: { project: { ...lumen, members: [igor], canManageMembers: false } },
      },
    });
    open();
    const members = await screen.findByRole('region', { name: 'Members' });
    const list = await within(members).findByRole('list', { name: 'Members' });
    expect(within(list).getByRole('listitem')).toHaveTextContent('Igor Volkov');
    expect(within(members).queryByRole('searchbox', { name: 'Add member' })).not.toBeInTheDocument();
    expect(within(members).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => String(input).includes('member-candidates'))).toBe(false),
    );
  });
});

describe('project settings: hidden project', () => {
  it('shows "Page not found" for a project the user does not see', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna } });
    open('/p/secret/settings');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('project settings in Russian', () => {
  it('uses the texts of the mockup', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects/lumen-crm': { body: { project: lumen } } });
    open('/p/lumen-crm/settings', ['ru']);
    expect(await screen.findByRole('heading', { name: 'Токен для кита' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Изменения' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Настройки' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Перевыпустить токен' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Архивировать' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Как подключить кит' })).toBeInTheDocument();
  });
});
