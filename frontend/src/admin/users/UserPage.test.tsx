import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { annaPage, billing, mobile, oleg, pavelMe, projects, teamsList, warehouse } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path = '/admin/users/u1') {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages: ['en'] },
  );
}

function calls(fetchMock: ReturnType<typeof mockFetch>, method: string, url: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && String(input) === url);
}

const base = {
  'GET /api/web/me': { body: oleg },
  'GET /api/web/admin/users/u1': { body: annaPage() },
  'GET /api/web/admin/teams': { body: teamsList },
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin user page', () => {
  it('shows the name, email, date joined and last sign-in', async () => {
    mockFetch(base);
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'Anna Petrova' })).toBeInTheDocument();
    expect(screen.getByText(/anna@lumen\.dev · in the Hub since 2 December · last sign-in/)).toBeInTheDocument();
  });

  // @scenario teams :: Back to users
  it('"Users" above the name opens the Users page', async () => {
    const user = userEvent.setup();
    mockFetch({ ...base, 'GET /api/web/admin/users': { body: { users: [], noProjectUsers: [], canManageRoles: true } } });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Anna Petrova' });
    const main = screen.getByRole('main');
    await user.click(within(main).getByRole('link', { name: 'Users' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/users$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
  });

  // @scenario teams :: Projects with their teams
  it('lists the projects with the teams that give them', async () => {
    mockFetch(base);
    open();
    const list = await screen.findByRole('list', { name: 'Sees projects · 3' });
    const lumen = within(list).getByText('Lumen CRM').closest('li') as HTMLElement;
    expect(lumen).toHaveTextContent('via Billing and Mobile');
    expect(within(list).getByText('Romashka site').closest('li')).toHaveTextContent('via Billing');
  });

  // @scenario teams :: Teams of a user changed
  it('saves the selected team chips and lists the new project; "Save" is disabled while nothing changed', async () => {
    const user = userEvent.setup();
    const saved = annaPage({
      teams: [billing, mobile, warehouse],
      projects: {
        all: false,
        items: [
          ...annaPage().projects.items,
          { ...projects.warehousePro, via: { teams: ['Warehouse'], owner: false, member: false } },
        ],
      },
    });
    const fetchMock = mockFetch({ ...base, 'PUT /api/web/admin/users/u1/teams': { body: saved } });
    open();

    const teams = await screen.findByRole('group', { name: 'Teams' });
    await within(teams).findByRole('button', { name: 'Warehouse' });
    const save = within(teams).getByRole('button', { name: 'Save' });
    expect(within(teams).getByRole('button', { name: 'Billing' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(teams).getByRole('button', { name: 'Warehouse' })).toHaveAttribute('aria-pressed', 'false');
    expect(save).toBeDisabled();

    await user.click(within(teams).getByRole('button', { name: 'Warehouse' }));
    expect(save).toBeEnabled();
    await user.click(within(teams).getByRole('button', { name: 'Warehouse' }));
    expect(save).toBeDisabled();

    await user.click(within(teams).getByRole('button', { name: 'Warehouse' }));
    await user.click(save);

    const put = calls(fetchMock, 'PUT', '/api/web/admin/users/u1/teams');
    expect(put).toHaveLength(1);
    expect(JSON.parse(String(put[0][1]?.body))).toEqual({ teamIds: ['1', '2', '3'] });

    const list = await screen.findByRole('list', { name: 'Sees projects · 4' });
    expect(within(list).getByText('Warehouse Pro').closest('li')).toHaveTextContent('via Warehouse');
    expect(within(teams).getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  // @scenario teams :: All links of a user
  it('shows the user\'s client links and "All links" opens the Links page filtered to the user', async () => {
    const user = userEvent.setup();
    mockFetch(base);
    open();
    const links = await screen.findByRole('region', { name: 'Client links' });
    expect(within(links).getByText('Invoice export: clarifications')).toBeInTheDocument();
    expect(within(links).getByText('Open')).toBeInTheDocument();
    expect(within(links).getByText('Lumen CRM · sent 5 of 7')).toBeInTheDocument();
    await user.click(within(links).getByRole('link', { name: 'All links' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/links?author=u1');
  });

  // @scenario developer-access :: Configured administrator promotes a developer
  it('lets the configured administrator switch the role to Administrator', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'PUT /api/web/admin/users/u1/role': { body: annaPage({ role: 'admin' }) },
    });
    open();
    const role = await screen.findByRole('radiogroup', { name: 'Role' });
    expect(within(role).getByRole('radio', { name: 'Developer' })).toBeChecked();
    await user.click(within(role).getByRole('radio', { name: 'Administrator' }));

    const put = calls(fetchMock, 'PUT', '/api/web/admin/users/u1/role');
    expect(put).toHaveLength(1);
    expect(JSON.parse(String(put[0][1]?.body))).toEqual({ role: 'admin' });
    expect(await within(role).findByRole('radio', { name: 'Administrator' })).toBeChecked();
  });

  // @scenario developer-access :: Other administrator cannot change roles
  it('shows the role switch read-only to another administrator', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'GET /api/web/me': { body: pavelMe },
      'GET /api/web/admin/users/u1': { body: annaPage({ can: { changeRole: false, editTeams: true, closeAccess: true } }) },
    });
    open();
    const role = await screen.findByRole('radiogroup', { name: 'Role' });
    expect(within(role).getByRole('radio', { name: 'Developer' })).toBeDisabled();
    expect(within(role).getByRole('radio', { name: 'Administrator' })).toBeDisabled();
    expect(screen.getByText('Only the configured administrator changes roles.')).toBeInTheDocument();
    await user.click(within(role).getByRole('radio', { name: 'Administrator' }));
    expect(calls(fetchMock, 'PUT', '/api/web/admin/users/u1/role')).toHaveLength(0);
  });

  // @scenario developer-access :: Closing needs confirmation
  it('closes the access only after the confirmation; cancelling sends nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'POST /api/web/admin/users/u1/close-access': { body: annaPage({ access: 'closed', can: { changeRole: true, editTeams: true, closeAccess: true } }) },
    });
    open();
    const card = await screen.findByRole('region', { name: 'Close access to the Hub' });

    await user.click(within(card).getByRole('button', { name: 'Close access' }));
    const dialog = screen.getByRole('dialog', { name: 'Close Anna Petrova’s access?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/api/web/admin/users/u1/close-access')).toHaveLength(0);
    expect(within(card).getByRole('button', { name: 'Close access' })).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Close access' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close access' }));
    const post = calls(fetchMock, 'POST', '/api/web/admin/users/u1/close-access');
    expect(post).toHaveLength(1);
    expect(JSON.parse(String(post[0][1]?.body))).toEqual({ confirm: true });
    expect(await within(card).findByText('The access is closed. Inviting this email again restores it.')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Close access' })).not.toBeInTheDocument();
  });

  // @scenario developer-access :: Other administrator cannot close an administrator's access
  it('does not offer "Close access" when the API says the viewer may not close it', async () => {
    mockFetch({
      ...base,
      'GET /api/web/me': { body: pavelMe },
      'GET /api/web/admin/users/u1': {
        body: annaPage({ role: 'admin', can: { changeRole: false, editTeams: true, closeAccess: false } }),
      },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Anna Petrova' });
    expect(screen.queryByRole('button', { name: 'Close access' })).not.toBeInTheDocument();
  });

  it('shows "Page not found" for an unknown user', async () => {
    mockFetch({ ...base, 'GET /api/web/admin/users/u1': { status: 404, body: { error: { code: 'not_found', message: 'Not found' } } } });
    open();
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});
