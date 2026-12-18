import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { anna, changeList, changePage, lumen } from './testData';

function Location() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

function open(path = '/p/lumen-crm', languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

const base = {
  'GET /api/web/me': { body: anna },
  'GET /api/web/projects/lumen-crm': { body: { project: lumen } },
  'GET /api/web/projects/lumen-crm/changes?status=active': { body: changeList('active') },
  'GET /api/web/projects/lumen-crm/changes?status=archived': { body: changeList('archived') },
  'GET /api/web/projects/lumen-crm/changes?status=all': { body: changeList('all') },
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function rowNames() {
  const table = screen.getByRole('table', { name: 'Changes' });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

describe('dev-project: the changes of a project', () => {
  // @scenario change-tracking :: Active tab
  it('selects "Active 3" first, with "Archived 2" and "All 5", and lists the 3 active changes', async () => {
    mockFetch(base);
    open();

    expect(await screen.findByRole('cell', { name: 'add-invoice-export' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Active 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Archived 2' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'All 5' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['add-invoice-export', 'fix-vat-rounding', 'client-roles']);

    const first = screen.getAllByRole('row')[1];
    expect(within(first).getByText('feature/invoice-export')).toBeInTheDocument();
    expect(within(first).getByText('Active')).toBeInTheDocument();
    expect(within(first).getByText('4')).toBeInTheDocument();
    expect(within(first).getByText('1 open, 1 closed')).toBeInTheDocument();
    expect(within(screen.getAllByRole('row')[2]).getByText('1 open')).toBeInTheDocument();
    expect(within(screen.getAllByRole('row')[3]).getByText('none')).toBeInTheDocument();
  });

  // @scenario change-tracking :: Archived tab
  it('"Archived 2" lists only the 2 archived changes', async () => {
    const user = userEvent.setup();
    mockFetch(base);
    open();
    await screen.findByRole('cell', { name: 'add-invoice-export' });

    await user.click(screen.getByRole('button', { name: 'Archived 2' }));

    expect(await screen.findByRole('cell', { name: 'old-import' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['old-import', 'legacy-reports']);
    expect(screen.getByRole('button', { name: 'Archived 2' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText('Archived', { selector: '.status-badge' })).toHaveLength(2);
  });

  // @scenario change-tracking :: Change row opens the change
  it('pressing the row "add-invoice-export" opens its change page', async () => {
    const user = userEvent.setup();
    mockFetch({ ...base, 'GET /api/web/projects/lumen-crm/changes/add-invoice-export?filter=all': { body: changePage() } });
    open();
    const row = (await screen.findByRole('cell', { name: 'add-invoice-export' })).closest('tr')!;

    await user.click(within(row).getByText('feature/invoice-export'));

    expect(screen.getByTestId('location')).toHaveTextContent('/p/lumen-crm/changes/add-invoice-export');
    expect(await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ })).toBeInTheDocument();
  });

  // @scenario change-tracking :: Loading placeholder
  it('shows "Getting changes from the repository…" instead of the list while the changes load', async () => {
    // A request that never answers keeps the page loading.
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/web/me') return Promise.resolve(Response.json(anna));
        if (url === '/api/web/projects/lumen-crm') return Promise.resolve(Response.json({ project: lumen }));
        return new Promise<Response>(() => undefined);
      }),
    );
    open();

    expect(await screen.findByText('Getting changes from the repository…')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the Russian texts of the tabs and the links', async () => {
    mockFetch(base);
    open('/p/lumen-crm', ['ru']);
    expect(await screen.findByRole('button', { name: 'Активные 3' })).toBeInTheDocument();
    expect(screen.getByText('1 открыта, 1 закрыта')).toBeInTheDocument();
    expect(screen.getByText('нет')).toBeInTheDocument();
  });
});
