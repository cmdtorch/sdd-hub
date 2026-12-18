import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { billing, mobile, oleg, warehouse } from '../users/testData';
import { auditEvent, auditPage, client, hub, persons } from '../projects/testData';

function open(path = '/admin/audit', languages = ['en']) {
  return renderWithProviders(<AppRoutes />, { path, languages });
}

function rows() {
  const table = screen.getByRole('table', { name: 'Audit' });
  return within(table).getAllByRole('row').slice(1);
}

function events() {
  return rows().map((row) => within(row).getAllByRole('cell')[2].textContent);
}

const memberAdded = auditEvent(
  '2026-12-14T15:02:00Z',
  persons.oleg,
  'team.member_added',
  { teamId: 3, team: 'Warehouse', userId: 4, user: 'Maria Kim' },
  [warehouse],
);
const linkCreated = auditEvent(
  '2026-12-14T14:40:00Z',
  persons.anna,
  'link.created',
  { link: 'Invoice export: details', project: 'Lumen CRM' },
  [billing, mobile],
);
const answersSent = auditEvent(
  '2026-12-14T10:05:00Z',
  client,
  'link.answers_sent',
  { link: 'Invoice export: details', sent: 5, total: 7 },
  [billing, mobile],
);
const portalCreated = auditEvent(
  '2026-12-10T17:02:00Z',
  persons.pavel,
  'project.created',
  { projectId: 14, project: 'Internal portal' },
  [],
);

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin audit page', () => {
  it('lists time, actor, event and teams of each entry, "—" for no team', async () => {
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/audit': { body: auditPage([memberAdded, linkCreated, answersSent, portalCreated]) },
    });
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Audit' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Audit' });
    const [first, , third, fourth] = rows();
    const cells = within(first).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent(/\d{2}:\d{2}/);
    expect(cells[1]).toHaveTextContent('Oleg Smirnov');
    expect(cells[2]).toHaveTextContent('Added Maria Kim to team «Warehouse»');
    expect(within(cells[3]).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['Warehouse']);
    expect(within(third).getAllByRole('cell')[1]).toHaveTextContent('Client by link');
    expect(within(third).getAllByRole('cell')[2]).toHaveTextContent('Sent answers in «Invoice export: details» — 5 of 7');
    expect(within(fourth).getAllByRole('cell')[2]).toHaveTextContent('Created project «Internal portal»');
    expect(within(fourth).getAllByRole('cell')[3]).toHaveTextContent('—');
  });

  // @scenario audit-log :: Event texts
  it('renders every kind of event from its kind and parameters', async () => {
    const at = '2026-12-14T12:00:00Z';
    const all = [
      auditEvent(at, persons.oleg, 'user.invited', { user: 'Anna Petrova', role: 'developer' }, []),
      auditEvent(at, persons.oleg, 'user.role_changed', { user: 'Pavel Zaitsev', role: 'admin' }, []),
      auditEvent(at, persons.oleg, 'user.teams_changed', { user: 'Anna Petrova', teams: ['Billing', 'Mobile'] }, []),
      auditEvent(at, persons.oleg, 'user.teams_changed', { user: 'Elena Sokolova', teams: [] }, []),
      auditEvent(at, persons.oleg, 'user.access_closed', { user: 'Elena Sokolova' }, []),
      auditEvent(at, persons.oleg, 'team.created', { team: 'Contractors' }, []),
      auditEvent(at, persons.oleg, 'team.renamed', { old: 'Billing', new: 'Payments' }, []),
      auditEvent(at, persons.oleg, 'team.deleted', { team: 'Contractors' }, []),
      auditEvent(at, persons.oleg, 'team.member_added', { team: 'Warehouse', user: 'Maria Kim' }, []),
      auditEvent(at, persons.oleg, 'team.member_removed', { team: 'Warehouse', user: 'Maria Kim' }, []),
      auditEvent(at, persons.pavel, 'project.created', { project: 'Internal portal' }, []),
      auditEvent(at, persons.oleg, 'project.teams_changed', { project: 'Lumen CRM', teams: ['Billing', 'Mobile'] }, []),
      auditEvent(at, persons.oleg, 'project.teams_changed', { project: 'Lumen CRM', teams: [] }, []),
      auditEvent(at, persons.anna, 'project.member_added', { project: 'Lumen CRM', user: 'Igor Volkov' }, []),
      auditEvent(at, persons.anna, 'project.member_removed', { project: 'Lumen CRM', user: 'Igor Volkov' }, []),
      auditEvent(at, persons.pavel, 'project.token_reissued', { project: 'Warehouse Pro' }, []),
      auditEvent(at, persons.pavel, 'project.archived', { project: 'Warehouse Pro' }, []),
      auditEvent(at, persons.anna, 'link.created', { link: 'VAT rates', project: 'Lumen CRM' }, []),
      auditEvent(at, persons.anna, 'link.closed', { link: 'VAT rates' }, []),
      auditEvent(at, hub, 'link.closed_by_hub', { link: 'VAT rates', reason: 'expired' }, []),
      auditEvent(at, hub, 'link.closed_by_hub', { link: 'VAT rates', reason: 'archived' }, []),
      auditEvent(at, hub, 'link.closed_by_hub', { link: 'VAT rates', reason: 'coding' }, []),
      auditEvent(at, hub, 'link.closed_by_hub', { link: 'VAT rates', reason: 'project archived' }, []),
      auditEvent(at, client, 'link.answers_sent', { link: 'VAT rates', sent: 2, total: 3 }, []),
      auditEvent(at, persons.oleg, 'something.new', {}, [], 'Did something new'),
    ];
    mockFetch({ 'GET /api/web/me': { body: oleg }, 'GET /api/web/admin/audit': { body: auditPage(all) } });
    open();
    await screen.findByRole('table', { name: 'Audit' });
    expect(events()).toEqual([
      'Invited Anna Petrova as developer',
      'Made Pavel Zaitsev administrator',
      'Changed the teams of Anna Petrova to Billing, Mobile',
      'Changed the teams of Elena Sokolova to no teams',
      'Closed the access of Elena Sokolova',
      'Created team «Contractors»',
      'Renamed team «Billing» to «Payments»',
      'Deleted team «Contractors»',
      'Added Maria Kim to team «Warehouse»',
      'Removed Maria Kim from team «Warehouse»',
      'Created project «Internal portal»',
      'Opened project Lumen CRM to Billing, Mobile',
      'Opened project Lumen CRM to no teams',
      'Added Igor Volkov to project Lumen CRM',
      'Removed Igor Volkov from project Lumen CRM',
      'Reissued the token of project Warehouse Pro',
      'Archived project Warehouse Pro',
      'Created link «VAT rates» in Lumen CRM',
      'Closed link «VAT rates»',
      'Link «VAT rates» closed: expired',
      'Link «VAT rates» closed: change archived',
      'Link «VAT rates» closed: change moved on to writing code',
      'Link «VAT rates» closed: project archived',
      'Sent answers in «VAT rates» — 2 of 3',
      'Did something new',
    ]);
    expect(within(rows()[19]).getAllByRole('cell')[1]).toHaveTextContent('Hub');
  });

  it('renders the entries in Russian', async () => {
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/audit': { body: auditPage([memberAdded, answersSent]) },
    });
    open('/admin/audit', ['ru']);
    await screen.findByRole('table', { name: 'Аудит' });
    const table = screen.getByRole('table', { name: 'Аудит' });
    const [first, second] = within(table).getAllByRole('row').slice(1);
    expect(first).toHaveTextContent('Добавил(а) Maria Kim в команду «Warehouse»');
    expect(second).toHaveTextContent('Клиент по ссылке');
    expect(second).toHaveTextContent('Отправил ответы в «Invoice export: details» — 5 из 7');
  });

  // @scenario audit-log :: Team filter on audit
  it('lists only the entries whose teams include Mobile when "Mobile" is picked', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/audit': { body: auditPage([memberAdded, linkCreated, answersSent, portalCreated]) },
      'GET /api/web/admin/audit?teamId=2': { body: auditPage([linkCreated, answersSent], mobile) },
    });
    open();
    await screen.findByRole('table', { name: 'Audit' });
    const filter = screen.getByRole('radiogroup', { name: 'Team' });
    expect(within(filter).getByRole('radio', { name: 'All teams' })).toBeChecked();
    await user.click(within(filter).getByRole('radio', { name: 'Mobile' }));

    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(events()).toEqual([
      'Created link «Invoice export: details» in Lumen CRM',
      'Sent answers in «Invoice export: details» — 5 of 7',
    ]);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toContain('/api/web/admin/audit?teamId=2');
    expect(within(filter).getByRole('radio', { name: 'Mobile' })).toBeChecked();
  });

  // @scenario audit-log :: Newest first
  it('lists the 15:02 entry above the 10:05 entry of the same day', async () => {
    mockFetch({
      'GET /api/web/me': { body: oleg },
      'GET /api/web/admin/audit': { body: auditPage([answersSent, memberAdded]) },
    });
    open();
    await screen.findByRole('table', { name: 'Audit' });
    expect(events()).toEqual([
      'Added Maria Kim to team «Warehouse»',
      'Sent answers in «Invoice export: details» — 5 of 7',
    ]);
    const times = rows().map((row) => within(row).getAllByRole('cell')[0].textContent ?? '');
    const local = (iso: string) =>
      new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
    expect(times[0]).toContain(local('2026-12-14T15:02:00Z'));
    expect(times[1]).toContain(local('2026-12-14T10:05:00Z'));
  });
});
