import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { billingPage, oleg, people, teamsList } from '../users/testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = '/admin/teams/1') {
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
  'GET /api/web/admin/teams/1': { body: billingPage() },
  'GET /api/web/admin/teams': { body: teamsList },
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin team page', () => {
  it('shows the name, the counts and each member with the other teams they are in', async () => {
    mockFetch(base);
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'Billing' })).toBeInTheDocument();
    expect(screen.getByText('3 members · 2 projects')).toBeInTheDocument();
    const members = screen.getByRole('list', { name: 'Members' });
    expect(within(members).getByText('Anna Petrova').closest('li')).toHaveTextContent('also in: Mobile');
    expect(within(members).getByText('Igor Volkov').closest('li')).toHaveTextContent('only in this team');
    expect(within(members).getByText('Pavel Zaitsev').closest('li')).toHaveTextContent('Administrator');
  });

  // @scenario teams :: Back to teams
  it('"Teams" above the team name opens the Teams page', async () => {
    const user = userEvent.setup();
    mockFetch(base);
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Teams' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/teams$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Teams' })).toBeInTheDocument();
  });

  // @scenario teams :: Member added
  it('adds Maria, chosen among users not in the team, and lists her', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'GET /api/web/admin/teams/1/member-candidates?q=': {
        body: { users: [{ id: 'u4', name: 'Maria Kim', email: 'maria@lumen.dev', role: 'developer' }] },
      },
      'POST /api/web/admin/teams/1/members': {
        body: billingPage([people.anna, people.igor, people.maria, people.pavel]),
      },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Add member' }));
    await user.click(await screen.findByRole('button', { name: 'Add Maria Kim (maria@lumen.dev)' }));

    const post = calls(fetchMock, 'POST', '/api/web/admin/teams/1/members');
    expect(post).toHaveLength(1);
    expect(JSON.parse(String(post[0][1]?.body))).toEqual({ userId: 'u4' });
    const members = screen.getByRole('list', { name: 'Members' });
    expect(await within(members).findByText('Maria Kim')).toBeInTheDocument();
    expect(screen.getByText('4 members · 2 projects')).toBeInTheDocument();
  });

  // @scenario teams :: Member removed
  it('"Remove from team" removes Igor from the list', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'DELETE /api/web/admin/teams/1/members/u2': { body: billingPage([people.anna, people.pavel]) },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Remove Igor Volkov from team' }));
    expect(calls(fetchMock, 'DELETE', '/api/web/admin/teams/1/members/u2')).toHaveLength(1);
    const members = screen.getByRole('list', { name: 'Members' });
    await waitFor(() => expect(within(members).queryByText('Igor Volkov')).not.toBeInTheDocument());
  });

  // @scenario teams :: Team renamed
  it('renames Billing to "Payments"', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'PATCH /api/web/admin/teams/1': { body: billingPage(undefined, 'Payments') },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename team' });
    const field = within(dialog).getByLabelText('Team name');
    expect(field).toHaveValue('Billing');
    await user.clear(field);
    await user.type(field, 'Payments');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    const patch = calls(fetchMock, 'PATCH', '/api/web/admin/teams/1');
    expect(patch).toHaveLength(1);
    expect(JSON.parse(String(patch[0][1]?.body))).toEqual({ name: 'Payments' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Payments' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // @scenario teams :: Rename refused
  it('refuses an empty name and a taken name; the name stays Billing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      ...base,
      'PATCH /api/web/admin/teams/1': { status: 409, body: { error: { code: 'name_taken', message: 'A team with this name exists', field: 'name' } } },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename team' });
    const field = within(dialog).getByLabelText('Team name');

    await user.clear(field);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Enter a team name')).toBeInTheDocument();
    expect(calls(fetchMock, 'PATCH', '/api/web/admin/teams/1')).toHaveLength(0);

    await user.type(field, 'Mobile');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('A team with this name exists')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Billing' })).toBeInTheDocument();
  });

  // @scenario teams :: Team deleted
  it('deletes the team after the confirmation and opens the Teams page without it', async () => {
    const user = userEvent.setup();
    const after = { ...teamsList, teams: teamsList.teams.filter((t) => t.id !== '1') };
    const fetchMock = mockFetch({
      ...base,
      'GET /api/web/admin/teams': { body: after },
      'POST /api/web/admin/teams/1/delete': { body: after },
    });
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete team “Billing”?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    const post = calls(fetchMock, 'POST', '/api/web/admin/teams/1/delete');
    expect(post).toHaveLength(1);
    expect(JSON.parse(String(post[0][1]?.body))).toEqual({ confirm: true });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/teams$/));
    const table = await screen.findByRole('table', { name: 'Teams' });
    expect(within(table).queryByRole('row', { name: /Billing/ })).not.toBeInTheDocument();
  });

  // @scenario teams :: Team deletion cancelled
  it('cancelling the confirmation keeps the team and sends nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(base);
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/api/web/admin/teams/1/delete')).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1, name: 'Billing' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/teams/1');
  });

  // @scenario teams :: Team projects tab
  it('the Projects tab lists Lumen CRM and Romashka site', async () => {
    const user = userEvent.setup();
    mockFetch(base);
    open();
    await screen.findByRole('heading', { level: 1, name: 'Billing' });
    await user.click(screen.getByRole('tab', { name: 'Projects 2' }));
    const list = screen.getByRole('list', { name: 'Projects' });
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Lumen CRM', 'Romashka site']);
    expect(screen.getByRole('tab', { name: 'Projects 2' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows "Page not found" for an unknown team', async () => {
    mockFetch({ ...base, 'GET /api/web/admin/teams/1': { status: 404, body: { error: { code: 'not_found', message: 'Not found' } } } });
    open();
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});
