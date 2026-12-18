import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { oleg, usersList } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path = '/admin/users') {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages: ['en'] },
  );
}

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-17T18:00:00+00:00'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('admin users page', () => {
  // @scenario teams :: Users listed
  it('lists each user with name, email, role, team chips, the projects they see and the last sign-in', async () => {
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/users': { body: usersList } });
    open();

    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Users' });

    const anna = within(table).getByRole('row', { name: /Anna Petrova/ });
    expect(within(anna).getByRole('link', { name: 'Anna Petrova' })).toHaveAttribute('href', '/admin/users/u1');
    expect(within(anna).getByText('anna@lumen.dev')).toBeInTheDocument();
    expect(within(anna).getByText('Developer')).toBeInTheDocument();
    expect(within(anna).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Billing', 'Mobile']);
    expect(within(anna).getByText('3')).toBeInTheDocument();

    const olegRow = within(table).getByRole('row', { name: /Oleg Smirnov/ });
    expect(within(olegRow).getByText('Administrator')).toBeInTheDocument();
    expect(within(olegRow).getByText('All · 5')).toBeInTheDocument();

    const elena = within(table).getByRole('row', { name: /Elena Sokolova/ });
    expect(within(elena).getByText('No teams')).toBeInTheDocument();
    expect(within(elena).getByText('0 — no access')).toBeInTheDocument();

    expect(within(table).getByRole('row', { name: /Igor Volkov/ })).toHaveTextContent('yesterday');
  });

  // @scenario teams :: Developer without team warned
  it('names the developer who sees no project and "Add to team" opens her user page', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/users': { body: usersList } });
    open();

    const warning = await screen.findByText('Elena Sokolova is not in any team and sees no projects.');
    const notice = warning.closest('.admin-notice') as HTMLElement;
    const link = within(notice).getByRole('link', { name: 'Add to team' });
    expect(link).toHaveAttribute('href', '/admin/users/u5');

    await user.click(link);
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/u5');
  });

  it('shows no warning when every developer sees a project', async () => {
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/users': { body: { ...usersList, noProjectUsers: [] } },
    });
    open();
    await screen.findByRole('table', { name: 'Users' });
    expect(screen.queryByText(/is not in any team/)).not.toBeInTheDocument();
  });

  it('"Add user" opens the invitation form', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/users': { body: usersList } });
    open();
    await user.click(screen.getByRole('link', { name: 'Add user' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/new');
  });

  it('opens a user page from the row', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/users': { body: usersList } });
    open();
    const table = await screen.findByRole('table', { name: 'Users' });
    await user.click(within(table).getByText('igor@lumen.dev'));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/u2');
  });
});
