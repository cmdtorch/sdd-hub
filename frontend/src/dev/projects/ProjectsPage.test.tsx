import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';

const anna = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev', role: 'developer' };

function row(name: string, slug: string, extra: Record<string, unknown> = {}) {
  return {
    id: slug,
    name,
    slug,
    archived: false,
    archivedAt: null,
    createdAt: '2026-12-01T10:00:00+00:00',
    activeChanges: 0,
    unanswered: 0,
    lastUploadAt: null,
    ...extra,
  };
}

const lumen = row('Lumen CRM', 'lumen-crm', { activeChanges: 3, unanswered: 4 });
const mobile = row('Mobile Bank Lite', 'mobile-bank-lite', { activeChanges: 2, unanswered: 3 });
const warehouse = row('Warehouse Pro', 'warehouse-pro', { activeChanges: 1 });

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = '/projects', languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

/** The project names of the table rows, in order. */
function listedProjects() {
  const table = screen.getByRole('table', { name: 'Projects' });
  const bodyRows = within(table).getAllByRole('row').slice(1);
  return bodyRows.map((r) => within(r).getAllByRole('cell')[0].textContent);
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('"My projects"', () => {
  it('lists the projects with active changes and unanswered questions', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen, mobile, warehouse] } } });
    open();

    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Projects' });
    expect(listedProjects()).toEqual(['Lumen CRM', 'Mobile Bank Lite', 'Warehouse Pro']);
    const table = screen.getByRole('table', { name: 'Projects' });
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual([
      'Project',
      'Active changes',
      'Unanswered',
      'Updated',
    ]);
    const lumenRow = within(table).getAllByRole('row')[1];
    expect(within(lumenRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Lumen CRM', '3', '4', '—']);
    const warehouseRow = within(table).getAllByRole('row')[3];
    expect(within(warehouseRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Warehouse Pro', '1', '—', '—']);
  });

  // @scenario projects :: Search narrows the list
  it('keeps only Lumen CRM when the user types "lum"', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen, mobile, warehouse] } } });
    open();
    await screen.findByRole('table', { name: 'Projects' });

    await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'lum');

    expect(listedProjects()).toEqual(['Lumen CRM']);
  });

  it('ignores case in the search', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen, mobile, warehouse] } } });
    open();
    await screen.findByRole('table', { name: 'Projects' });

    await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'BANK');

    expect(listedProjects()).toEqual(['Mobile Bank Lite']);
  });

  // @scenario projects :: Search without match
  it('lists no project row when the user types "zzz"', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen, mobile, warehouse] } } });
    open();
    await screen.findByRole('table', { name: 'Projects' });

    await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'zzz');

    expect(listedProjects()).toEqual([]);
    expect(screen.queryByText('No projects yet')).not.toBeInTheDocument();
  });

  // @scenario projects :: Empty project list
  it('shows "No projects yet" and "Create project" opens the new project form', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [] } } });
    open();

    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Create project' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/projects/new');
    expect(screen.getByRole('heading', { level: 1, name: 'New project' })).toBeInTheDocument();
  });

  // @scenario projects :: Open a project
  it('opens the changes page of Lumen CRM when its row is pressed', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects': { body: { projects: [lumen, mobile, warehouse] } },
      'GET /api/web/projects/lumen-crm': { body: { project: { ...lumen, owner: null, members: [], token: { masked: '…3f9a', last4: '3f9a' }, canManageMembers: true, canCreateLinks: true } } },
    });
    open();
    const table = await screen.findByRole('table', { name: 'Projects' });

    await user.click(within(table).getAllByRole('row')[1].querySelectorAll('td')[2]);

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/p\/lumen-crm$/);
    expect(await screen.findByRole('heading', { level: 1, name: 'Lumen CRM' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Changes' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens a project by the link of its name', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen] } } });
    open();
    expect(await screen.findByRole('link', { name: 'Lumen CRM' })).toHaveAttribute('href', '/p/lumen-crm');
  });

  // @scenario projects :: Project archived
  it('marks an archived project "Archived"', async () => {
    mockFetch({
      'GET /api/web/me': { body: anna },
      'GET /api/web/projects': { body: { projects: [{ ...lumen, archived: true, archivedAt: '2026-12-10T09:00:00+00:00' }, mobile] } },
    });
    open();
    const table = await screen.findByRole('table', { name: 'Projects' });
    const [, lumenRow, mobileRow] = within(table).getAllByRole('row');
    expect(within(lumenRow).getByText('Archived')).toBeInTheDocument();
    expect(within(mobileRow).queryByText('Archived')).not.toBeInTheDocument();
  });

  it('"New project" opens the new project form', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen] } } });
    open();
    await user.click(screen.getByRole('link', { name: 'New project' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/projects/new');
  });

  // @scenario localization :: Developer switches language
  it('shows the list in Azerbaijani after pressing "AZ"', async () => {
    const user = userEvent.setup();
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen] } } });
    open();
    await screen.findByRole('table', { name: 'Projects' });

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'AZ' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Layihələr' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Layihələr' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yeni layihə' })).toBeInTheDocument();
  });

  it('shows the list in Russian per the mockup', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { body: { projects: [lumen] } } });
    open('/projects', ['ru']);
    const table = await screen.findByRole('table', { name: 'Проекты' });
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual([
      'Проект',
      'Активные изменения',
      'Без ответа',
      'Обновлён',
    ]);
    expect(screen.getByRole('link', { name: 'Новый проект' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Поиск проектов' })).toBeInTheDocument();
  });

  it('writes the update time of today, yesterday and an older day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 18, 0));
    try {
      mockFetch({
        'GET /api/web/me': { body: anna },
        'GET /api/web/projects': {
          body: {
            projects: [
              row('A', 'a', { lastUploadAt: new Date(2026, 11, 17, 14, 2).toISOString() }),
              row('B', 'b', { lastUploadAt: new Date(2026, 11, 16, 9, 0).toISOString() }),
              row('C', 'c', { lastUploadAt: new Date(2026, 11, 9, 9, 0).toISOString() }),
            ],
          },
        },
      });
      open();
      const table = await screen.findByRole('table', { name: 'Projects' });
      const updated = within(table)
        .getAllByRole('row')
        .slice(1)
        .map((r) => within(r).getAllByRole('cell')[3].textContent);
      expect(updated).toEqual(['today, 14:02', 'yesterday', '9 Dec']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the page and shows an error when the projects cannot be loaded', async () => {
    mockFetch({ 'GET /api/web/me': { body: anna }, 'GET /api/web/projects': { status: 500, body: { error: { code: 'server', message: 'x' } } } });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('The projects could not be loaded. Reload the page.');
  });
});
