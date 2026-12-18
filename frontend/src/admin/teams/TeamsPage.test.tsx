import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { billingPage, contractors, oleg, projects, teamsList } from '../users/testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = '/admin/teams') {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages: ['en'] },
  );
}

function posts(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.filter(([input, init]) => init?.method === 'POST' && String(input) === '/api/web/admin/teams');
}

const contractorsTeam = {
  ...contractors,
  createdAt: '2026-12-17T10:00:00+00:00',
  memberCount: 0,
  projectCount: 0,
  members: [],
  projects: [],
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin teams page', () => {
  it('lists every team with its members and its projects', async () => {
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/teams': { body: teamsList } });
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Teams' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Teams' });
    const billing = within(table).getByRole('row', { name: /Billing/ });
    expect(billing).toHaveTextContent('3 people');
    expect(within(billing).getByText('AP')).toBeInTheDocument();
    expect(within(billing).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Lumen CRM', 'Romashka site']);
    expect(within(table).getByRole('row', { name: /Warehouse/ })).toHaveTextContent('1 person');
  });

  // @scenario teams :: Team created
  it('creates "Contractors" and lists it with 0 members and 0 projects', async () => {
    const user = userEvent.setup();
    let created = false;
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/teams': () => ({
        body: created ? { ...teamsList, teams: [...teamsList.teams, contractorsTeam] } : teamsList,
      }),
      'POST /api/web/admin/teams': () => {
        created = true;
        return { status: 201, body: { team: { ...contractorsTeam, members: [] } } };
      },
    });
    open();
    await screen.findByRole('table', { name: 'Teams' });
    await user.click(screen.getByRole('button', { name: 'Create team' }));
    const dialog = screen.getByRole('dialog', { name: 'Create team' });
    await user.type(within(dialog).getByLabelText('Team name'), 'Contractors');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    expect(JSON.parse(String(posts(fetchMock)[0][1]?.body))).toEqual({ name: 'Contractors' });
    const row = await screen.findByRole('row', { name: /Contractors/ });
    expect(row).toHaveTextContent('0 people');
    expect(row).toHaveTextContent('0');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // @scenario teams :: Duplicate team name
  it('shows "A team with this name exists" and keeps the dialog open', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/teams': { body: teamsList },
      'POST /api/web/admin/teams': { status: 409, body: { error: { code: 'name_taken', message: 'A team with this name exists', field: 'name' } } },
    });
    open();
    await screen.findByRole('table', { name: 'Teams' });
    await user.click(screen.getByRole('button', { name: 'Create team' }));
    const dialog = screen.getByRole('dialog', { name: 'Create team' });
    await user.type(within(dialog).getByLabelText('Team name'), 'Billing');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(await within(dialog).findByText('A team with this name exists')).toBeInTheDocument();
    expect(screen.getAllByRole('row', { name: /Billing/ })).toHaveLength(1);
  });

  it('asks for a name before creating', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/teams': { body: teamsList } });
    open();
    await user.click(screen.getByRole('button', { name: 'Create team' }));
    const dialog = screen.getByRole('dialog', { name: 'Create team' });
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(within(dialog).getByText('Enter a team name')).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  // @scenario teams :: Project without teams noted
  it('names the project open to no team and "Open access" opens its admin project page', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/teams': { body: teamsList } });
    open();
    const text = await screen.findByText(/1 project is not open to any team: Internal portal\./);
    const notice = text.closest('.admin-notice') as HTMLElement;
    await user.click(within(notice).getByRole('link', { name: 'Open access' }));
    expect(screen.getByTestId('location')).toHaveTextContent(`/admin/projects/${projects.portal.slug}`);
  });

  // @scenario teams :: Open a team
  it('pressing the row "Billing" opens the page of team Billing', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/teams': { body: teamsList },
      'GET /api/web/admin/teams/1': { body: billingPage() },
    });
    open();
    const table = await screen.findByRole('table', { name: 'Teams' });
    await user.click(within(table).getByText('3 people'));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/teams/1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Billing' })).toBeInTheDocument();
  });
});
