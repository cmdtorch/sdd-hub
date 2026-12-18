import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../test/mockFetch';
import { renderApp } from '../test/renderApp';

const admin = { id: 'u0', name: 'Oleg Smirnov', email: 'oleg@lumen.dev', role: 'admin' };

beforeEach(() => {
  window.localStorage.clear();
  mockFetch({ 'GET /api/web/me': { body: admin } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('administration navigation', () => {
  // @scenario teams :: Admin navigation
  it('lists Users, Teams, Projects, Links and Audit in the side menu and "My projects" opens the project list', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/admin/users', languages: ['en'] });

    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();

    const menu = screen.getByRole('navigation', { name: 'Administration' });
    const links = within(menu).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Users', 'Teams', 'Projects', 'Links', 'Audit']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/admin/users',
      '/admin/teams',
      '/admin/projects',
      '/admin/links',
      '/admin/audit',
    ]);
    expect(within(menu).getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page');

    const header = screen.getByRole('banner');
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(await within(header).findByText('Oleg Smirnov')).toBeInTheDocument();

    await user.click(within(header).getByRole('link', { name: 'My projects' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByText('One project — one token for the kit in the repository.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Administration' })).not.toBeInTheDocument();
  });

  it('opens each admin page from the side menu', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/admin', languages: ['en'] });

    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Administration' });
    for (const name of ['Teams', 'Projects', 'Links', 'Audit']) {
      await user.click(within(menu).getByRole('link', { name }));
      expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
      expect(within(menu).getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('shows an "Administration" link in the developer header to administrators only', async () => {
    renderApp({ path: '/projects', languages: ['en'] });
    const header = screen.getByRole('banner');
    expect(await within(header).findByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/admin/users');
  });

  it('shows no "Administration" link to a developer', async () => {
    mockFetch({ 'GET /api/web/me': { body: { ...admin, name: 'Anna Petrova', role: 'developer' } } });
    renderApp({ path: '/projects', languages: ['en'] });
    const header = screen.getByRole('banner');
    expect(await within(header).findByText('Anna Petrova')).toBeInTheDocument();
    expect(within(header).getByText('AP')).toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });

  // @scenario developer-access :: Developer cannot open administration
  it('shows "Page not found" and no administration menu to a developer opening an admin address', async () => {
    mockFetch({ 'GET /api/web/me': { body: { ...admin, name: 'Igor Volkov', role: 'developer' } } });
    renderApp({ path: '/admin/users', languages: ['en'] });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Administration' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Users' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).queryByText('Administration')).not.toBeInTheDocument();
  });
});
