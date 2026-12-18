import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { annaPage, mobile, oleg, pavelMe, projects, teamsList, usersList, warehouse } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open() {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path: '/admin/users/new', languages: ['en'] },
  );
}

function posts(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.filter(([input, init]) => init?.method === 'POST' && String(input) === '/api/web/admin/users');
}

const base = {
  'GET /api/web/me': { body: oleg },
  'GET /api/web/admin/users': { body: usersList },
  'GET /api/web/admin/teams': { body: teamsList },
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('add user form', () => {
  // @scenario teams :: Invitation sent
  it('sends the invitation with email, name, role and teams, then the Users page confirms it and lists Maria', async () => {
    const user = userEvent.setup();
    let invited = false;
    const maria = {
      ...usersList.users[1],
      id: 'u4',
      name: 'Maria Kim',
      email: 'maria@lumen.dev',
      teams: [mobile, warehouse],
      lastSignInAt: null,
    };
    const fetchMock = mockFetch({
      ...base,
      'GET /api/web/admin/users': () => ({ body: invited ? { ...usersList, users: [...usersList.users, maria] } : usersList }),
      'GET /api/web/admin/users/preview-projects?teamId=2': { body: { projects: [projects.lumen, projects.mobileBank] } },
      'GET /api/web/admin/users/preview-projects?teamId=2&teamId=3': {
        body: { projects: [projects.lumen, projects.mobileBank, projects.warehousePro] },
      },
      'POST /api/web/admin/users': () => {
        invited = true;
        return { status: 201, body: { email: 'maria@lumen.dev', user: annaPage({ id: 'u4', name: 'Maria Kim', email: 'maria@lumen.dev' }) } };
      },
    });
    open();

    expect(screen.getByRole('heading', { level: 1, name: 'Add user' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Work email'), 'maria@lumen.dev');
    await user.type(screen.getByLabelText(/^Name/), 'Maria Kim');
    const teams = await screen.findByRole('group', { name: 'Teams' });
    await user.click(await within(teams).findByRole('button', { name: 'Mobile' }));
    await user.click(within(teams).getByRole('button', { name: 'Warehouse' }));
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    expect(JSON.parse(String(posts(fetchMock)[0][1]?.body))).toEqual({
      email: 'maria@lumen.dev',
      name: 'Maria Kim',
      role: 'developer',
      teamIds: ['2', '3'],
      language: 'en',
    });

    expect(await screen.findByText('An invitation was sent to maria@lumen.dev.')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/users$/);
    const row = await screen.findByRole('row', { name: /Maria Kim/ });
    expect(within(row).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Mobile', 'Warehouse']);
  });

  // @scenario teams :: Preview of visible projects
  it('previews the projects of the ticked teams, and says none without a team', async () => {
    const user = userEvent.setup();
    mockFetch({
      ...base,
      'GET /api/web/admin/users/preview-projects?teamId=2': { body: { projects: [projects.mobileBank, projects.lumen] } },
    });
    open();
    const preview = screen.getByRole('region', { name: 'Will see projects' });
    expect(within(preview).getByText('None yet. Without a team a developer sees no projects.')).toBeInTheDocument();

    const teams = await screen.findByRole('group', { name: 'Teams' });
    await user.click(await within(teams).findByRole('button', { name: 'Mobile' }));
    expect(await within(preview).findByText('Mobile Bank Lite')).toBeInTheDocument();
    expect(within(preview).getByText('Lumen CRM')).toBeInTheDocument();
    expect(within(preview).queryByText(/None yet/)).not.toBeInTheDocument();

    await user.click(within(teams).getByRole('button', { name: 'Mobile' }));
    expect(await within(preview).findByText('None yet. Without a team a developer sees no projects.')).toBeInTheDocument();
  });

  // @scenario teams :: Invalid email
  it('names an invalid email under the field and sends nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(base);
    open();
    await user.type(screen.getByLabelText('Work email'), 'maria@');
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toHaveAttribute('aria-invalid', 'true');
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it('shows the server\'s invalid-email answer under the field', async () => {
    const user = userEvent.setup();
    mockFetch({
      ...base,
      'POST /api/web/admin/users': { status: 422, body: { error: { code: 'invalid', message: 'Enter a valid email address', field: 'email' } } },
    });
    open();
    await user.type(screen.getByLabelText('Work email'), 'maria@lumen');
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
  });

  // @scenario teams :: Email already a user
  it('names a taken email under the field and stays on the form', async () => {
    const user = userEvent.setup();
    mockFetch({
      ...base,
      'POST /api/web/admin/users': { status: 409, body: { error: { code: 'email_taken', message: 'This person already has access', field: 'email' } } },
    });
    open();
    await user.type(screen.getByLabelText('Work email'), 'anna@lumen.dev');
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(await screen.findByText('This person already has access')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/new');
    expect(screen.queryByText(/An invitation was sent/)).not.toBeInTheDocument();
  });

  // @scenario teams :: Cancel adding a user
  it('"Cancel" opens the Users page and creates nobody', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(base);
    open();
    await user.type(screen.getByLabelText('Work email'), 'maria@lumen.dev');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/users$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  // @scenario developer-access :: Other administrator invites only developers
  it('does not let another administrator choose the Administrator role', async () => {
    mockFetch({
      ...base,
      'GET /api/web/me': { body: pavelMe },
      'GET /api/web/admin/users': { body: { ...usersList, canManageRoles: false } },
    });
    open();
    const role = screen.getByRole('radiogroup', { name: 'Role' });
    expect(within(role).getByRole('radio', { name: /Developer/ })).toBeChecked();
    await waitFor(() => expect(within(role).getByRole('radio', { name: /Administrator/ })).toBeDisabled());
  });

  it('lets the configured administrator invite an administrator', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'POST /api/web/admin/users': { status: 201, body: { email: 'kate@lumen.dev', user: annaPage() } },
    });
    open();
    const role = screen.getByRole('radiogroup', { name: 'Role' });
    await waitFor(() => expect(within(role).getByRole('radio', { name: /Administrator/ })).toBeEnabled());
    await user.type(screen.getByLabelText('Work email'), 'kate@lumen.dev');
    await user.click(within(role).getByRole('radio', { name: /Administrator/ }));
    await user.click(screen.getByRole('button', { name: 'Send invitation' }));
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    expect(JSON.parse(String(posts(fetchMock)[0][1]?.body))).toMatchObject({ email: 'kate@lumen.dev', role: 'admin', teamIds: [] });
  });
});
