import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { oleg, teamsList } from '../users/testData';
import { adminProjects, lumenPage } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path = '/admin/projects', languages = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

function routes(extra: Record<string, unknown> = {}) {
  return {
    'GET /api/web/me': { body: oleg },
    'GET /api/web/admin/projects': { body: adminProjects },
    'GET /api/web/admin/projects/lumen-crm': { body: lumenPage() },
    'GET /api/web/admin/teams': { body: teamsList },
    ...extra,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin projects page', () => {
  it('lists every project with its teams, changes, open links and last upload', async () => {
    mockFetch(routes());
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Projects' });
    const lumen = within(table).getByRole('row', { name: /Lumen CRM/ });
    expect(within(lumen).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Billing', 'Mobile']);
    const cells = within(lumen).getAllByRole('cell');
    expect(cells[2]).toHaveTextContent('3');
    expect(cells[3]).toHaveTextContent('2');
    expect(within(table).getByRole('row', { name: /Mobile Bank Lite/ })).toHaveTextContent('never');
    const portal = within(table).getByRole('row', { name: /Internal portal/ });
    expect(portal).toHaveTextContent('Visible to administrators only');
  });

  it('shows the page in Russian', async () => {
    mockFetch(routes());
    open('/admin/projects', ['ru']);
    expect(screen.getByRole('heading', { level: 1, name: 'Проекты' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Проекты' });
    expect(within(table).getByRole('row', { name: /Internal portal/ })).toHaveTextContent('Виден только администраторам');
    expect(within(table).getAllByRole('link', { name: /Изменить команды/ })).toHaveLength(5);
  });

  // @scenario teams :: Open a project from the admin list
  it('opens a project row on its admin page, and "Projects" above the name leads back', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    const table = await screen.findByRole('table', { name: 'Projects' });
    await user.click(within(table).getByRole('row', { name: /Lumen CRM/ }).querySelector('td:last-child') as HTMLElement);
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/projects/lumen-crm');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lumen CRM' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Teams' })).not.toBeInTheDocument();

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Projects' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/projects$/);
    expect(await screen.findByRole('table', { name: 'Projects' })).toBeInTheDocument();
  });

  // @scenario teams :: Edit teams from the list
  it('opens the project page with its teams editor open on "Edit teams"', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    const table = await screen.findByRole('table', { name: 'Projects' });
    await user.click(within(table).getByRole('link', { name: 'Edit teams of Lumen CRM' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/projects/lumen-crm');
    const editor = await screen.findByRole('group', { name: 'Teams' });
    expect(within(editor).getByRole('button', { name: 'Billing' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(editor).getByRole('button', { name: 'Mobile' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(editor).getByRole('button', { name: 'Warehouse' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(editor).getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  // @scenario teams :: New project from administration
  it('opens the new project form on "New project"', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    await screen.findByRole('table', { name: 'Projects' });
    await user.click(screen.getByRole('link', { name: 'New project' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects\/new$/);
    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
  });
});
