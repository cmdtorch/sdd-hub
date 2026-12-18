import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { oleg, teamsList, warehouse } from '../users/testData';
import { dmitryViaWarehouse, links, linksPage, lumenPage, projectRefs } from './testData';
import { billing, mobile } from '../users/testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path = '/admin/projects/lumen-crm', languages = ['en']) {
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

describe('admin project page', () => {
  it('shows the teams, the facts of the project and its client links', async () => {
    mockFetch(routes());
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'Lumen CRM' })).toBeInTheDocument();
    const teams = screen.getByRole('region', { name: 'Teams' });
    expect(within(teams).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Billing', 'Mobile']);

    const about = screen.getByRole('region', { name: 'About the project' });
    expect(within(about).getByText('Created').nextElementSibling).toHaveTextContent('Anna Petrova');
    expect(within(about).getByText('Token').nextElementSibling).toHaveTextContent('…a71c');
    expect(within(about).getByText('Active changes').nextElementSibling).toHaveTextContent('3');
    expect(within(about).getByText('Last upload')).toBeInTheDocument();

    const clientLinks = screen.getByRole('region', { name: 'Client links' });
    const items = within(clientLinks).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Invoice export: details');
    expect(items[0]).toHaveTextContent('Open');
    expect(items[2]).toHaveTextContent('Closed');
  });

  // @scenario teams :: Who sees the project
  it('lists who sees the project with the reason: owner, member, administrator and the teams', async () => {
    mockFetch(routes());
    open();
    const list = await screen.findByRole('list', { name: 'Who sees the project · 5' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Anna Petrova'),
      expect.stringContaining('Igor Volkov'),
      expect.stringContaining('Maria Kim'),
      expect.stringContaining('Oleg Smirnov'),
      expect.stringContaining('Pavel Zaitsev'),
    ]);
    expect(rows[0]).toHaveTextContent('owner, via Billing, Mobile');
    expect(rows[1]).toHaveTextContent('member, via Billing');
    expect(rows[2]).toHaveTextContent('via Mobile');
    expect(rows[3]).toHaveTextContent('administrator');
    expect(rows[4]).toHaveTextContent('administrator, Billing');
  });

  // @scenario teams :: Project teams edited
  it('adds Warehouse in the teams editor, saves, and lists its members "via Warehouse"', async () => {
    const user = userEvent.setup();
    let saved: unknown = null;
    const fetchMock = mockFetch(
      routes({
        'PUT /api/web/admin/projects/lumen-crm/teams': (init: RequestInit | undefined) => {
          saved = JSON.parse(String(init?.body));
          return { body: lumenPage([billing, mobile, warehouse], [dmitryViaWarehouse]) };
        },
      }),
    );
    open();
    const teams = await screen.findByRole('region', { name: 'Teams' });
    await user.click(within(teams).getByRole('button', { name: 'Edit teams' }));
    const editor = screen.getByRole('group', { name: 'Teams' });
    await user.click(within(editor).getByRole('button', { name: 'Warehouse' }));
    await user.click(within(editor).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(saved).toEqual({ teamIds: ['1', '2', '3'] }));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true);
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Teams' })).not.toBeInTheDocument());
    expect(within(screen.getByRole('region', { name: 'Teams' })).getAllByRole('listitem').map((c) => c.textContent)).toEqual([
      'Billing',
      'Mobile',
      'Warehouse',
    ]);
    const list = screen.getByRole('list', { name: 'Who sees the project · 6' });
    expect(within(list).getByText('Dmitry Orlov').closest('li')).toHaveTextContent('via Warehouse');
  });

  it('cancels the teams editor without saving', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open('/admin/projects/lumen-crm?edit=teams');
    const editor = await screen.findByRole('group', { name: 'Teams' });
    await user.click(within(editor).getByRole('button', { name: 'Billing' }));
    await user.click(within(editor).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Teams' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/projects\/lumen-crm$/);
  });

  it('shows "Page not found" for an unknown project', async () => {
    mockFetch(routes());
    open('/admin/projects/nope');
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });

  // @scenario teams :: All project links
  it('opens the Links page listing only the links of Lumen CRM on "All project links"', async () => {
    const user = userEvent.setup();
    mockFetch(
      routes({
        'GET /api/web/admin/links?project=lumen-crm': {
          body: linksPage([links.invoice, links.vat, links.draft], { project: projectRefs.lumen }),
        },
      }),
    );
    open();
    const clientLinks = await screen.findByRole('region', { name: 'Client links' });
    await user.click(within(clientLinks).getByRole('link', { name: 'All project links' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/links?project=lumen-crm');
    const table = await screen.findByRole('table', { name: 'Links' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[1].textContent)).toEqual([
      expect.stringContaining('Lumen CRM'),
      expect.stringContaining('Lumen CRM'),
      expect.stringContaining('Lumen CRM'),
    ]);
    expect(screen.getByRole('button', { name: 'Remove filter Project: Lumen CRM' })).toBeInTheDocument();
  });
});
