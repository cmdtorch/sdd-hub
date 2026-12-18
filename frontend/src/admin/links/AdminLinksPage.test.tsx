import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { annaPage, oleg, teamsList, warehouse } from '../users/testData';
import { links, linksPage, persons } from '../projects/testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function open(path = '/admin/links', languages = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

const all = [links.invoice, links.vat, links.onboarding, links.stock, links.landing, links.draft, links.staff];

function names() {
  const table = screen.getByRole('table', { name: 'Links' });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

function requested(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.map(([input]) => String(input)).filter((url) => url.startsWith('/api/web/admin/links'));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin links page', () => {
  it('lists every link with project and change, teams, author, status and "N of M"', async () => {
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/links': { body: linksPage(all) } });
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Links' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Links' });
    const invoice = within(table).getByRole('row', { name: /Invoice export: details/ });
    const cells = within(invoice).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('Lumen CRM');
    expect(cells[1]).toHaveTextContent('add-invoice-export');
    expect(within(cells[2]).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Billing', 'Mobile']);
    expect(cells[3]).toHaveTextContent('Anna Petrova');
    expect(cells[4]).toHaveTextContent('Open');
    expect(cells[5]).toHaveTextContent('5 of 7');
    expect(within(table).getByRole('row', { name: /Onboarding: texts/ })).toHaveTextContent('Closed');
    expect(within(within(table).getByRole('row', { name: /Staff rights/ })).getAllByRole('cell')[2]).toHaveTextContent('admins only');
  });

  // @scenario client-links :: Team filter
  it('lists only the links of projects open to Warehouse when the team "Warehouse" is picked', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/links': { body: linksPage(all) },
      'GET /api/web/admin/links?teamId=3': { body: linksPage([links.stock], { team: warehouse }) },
    });
    open();
    await screen.findByRole('table', { name: 'Links' });
    const filter = screen.getByRole('radiogroup', { name: 'Team' });
    expect(within(filter).getByRole('radio', { name: 'All teams' })).toBeChecked();
    await user.click(within(filter).getByRole('radio', { name: 'Warehouse' }));

    await waitFor(() => expect(names()).toEqual(['Stock report']));
    expect(requested(fetchMock)).toContain('/api/web/admin/links?teamId=3');
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/links?team=3');

    await user.click(within(filter).getByRole('radio', { name: 'All teams' }));
    await waitFor(() => expect(names()).toHaveLength(all.length));
  });

  // @scenario client-links :: Only open filter
  it('does not list closed links when "Only open" is ticked', async () => {
    const user = userEvent.setup();
    const openOnes = all.filter((row) => row.open);
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/links': { body: linksPage(all) },
      'GET /api/web/admin/links?open=true': { body: linksPage(openOnes, { onlyOpen: true }) },
    });
    open();
    await screen.findByRole('table', { name: 'Links' });
    expect(names()).toContain('Onboarding: texts');
    await user.click(screen.getByRole('checkbox', { name: 'Only open' }));

    await waitFor(() => expect(names()).not.toContain('Onboarding: texts'));
    expect(names()).not.toContain('Draft questions');
    expect(screen.getAllByText('Open').length).toBeGreaterThan(0);
    expect(within(screen.getByRole('table', { name: 'Links' })).queryByText('Closed')).not.toBeInTheDocument();
    expect(requested(fetchMock)).toContain('/api/web/admin/links?open=true');
    expect(screen.getByRole('checkbox', { name: 'Only open' })).toBeChecked();
  });

  // @scenario client-links :: Links of one author
  it('lists only Anna\'s links from "All links" on her page, with a removable "Author: Anna Petrova" filter', async () => {
    const user = userEvent.setup();
    const annas = [links.invoice, links.draft];
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/users/u1': { body: annaPage() },
      'GET /api/web/admin/teams': { body: teamsList },
      'GET /api/web/admin/links': { body: linksPage(all) },
      'GET /api/web/admin/links?authorId=u1': { body: linksPage(annas, { author: persons.anna }) },
    });
    open('/admin/users/u1');
    await user.click(await screen.findByRole('link', { name: 'All links' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/links?author=u1');
    await screen.findByRole('table', { name: 'Links' });
    await waitFor(() => expect(names()).toEqual(['Invoice export: details', 'Draft questions']));
    expect(screen.getByText('Author: Anna Petrova')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove filter Author: Anna Petrova' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/links$/);
    await waitFor(() => expect(names()).toHaveLength(all.length));
    expect(screen.queryByText('Author: Anna Petrova')).not.toBeInTheDocument();
  });

  // @scenario client-links :: Author without access marked
  it('marks Elena "no access to project" on her open link of Romashka site', async () => {
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/links': { body: linksPage(all) } });
    open();
    const table = await screen.findByRole('table', { name: 'Links' });
    const landing = within(table).getByRole('row', { name: /Landing texts/ });
    const cells = within(landing).getAllByRole('cell');
    expect(cells[3]).toHaveTextContent('Elena Sokolova');
    expect(cells[3]).toHaveTextContent('no access to project');
    expect(cells[4]).toHaveTextContent('Open');
    expect(within(table).getByRole('row', { name: /Invoice export: details/ })).not.toHaveTextContent('no access to project');
  });

  it('reads the team and "Only open" filters from the address', async () => {
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/links?teamId=3&open=true': { body: linksPage([links.stock], { team: warehouse, onlyOpen: true }) },
    });
    open('/admin/links?team=3&open=1');
    await screen.findByRole('table', { name: 'Links' });
    expect(requested(fetchMock)).toEqual(['/api/web/admin/links?teamId=3&open=true']);
    expect(screen.getByRole('radio', { name: 'Warehouse' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Only open' })).toBeChecked();
  });

  it('shows the page in Russian', async () => {
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/links': { body: linksPage(all) } });
    open('/admin/links', ['ru']);
    const table = await screen.findByRole('table', { name: 'Ссылки' });
    const landing = within(table).getByRole('row', { name: /Landing texts/ });
    expect(landing).toHaveTextContent('нет доступа к проекту');
    expect(landing).toHaveTextContent('Открыта');
    expect(landing).toHaveTextContent('1 из 5');
    expect(screen.getByRole('checkbox', { name: 'Только открытые' })).toBeInTheDocument();
  });
});
