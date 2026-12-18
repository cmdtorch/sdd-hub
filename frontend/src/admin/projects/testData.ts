/** Answers of the admin projects, links and audit API used by the component tests (shapes of backend/hub/admin, hub/links, hub/audit). */
import { billing, mobile, warehouse } from '../users/testData';

const anna = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' };
const igor = { id: 'u2', name: 'Igor Volkov', email: 'igor@lumen.dev' };
const dmitry = { id: 'u3', name: 'Dmitry Orlov', email: 'dmitry@lumen.dev' };
const maria = { id: 'u4', name: 'Maria Kim', email: 'maria@lumen.dev' };
const elena = { id: 'u5', name: 'Elena Sokolova', email: 'elena@lumen.dev' };
const pavel = { id: 'u6', name: 'Pavel Zaitsev', email: 'pavel@lumen.dev' };
const oleg = { id: 'u0', name: 'Oleg Smirnov', email: 'oleg@lumen.dev' };
export const persons = { anna, igor, dmitry, maria, elena, pavel, oleg };

const lumenRef = { id: '10', name: 'Lumen CRM', slug: 'lumen-crm' };
const mobileBankRef = { id: '11', name: 'Mobile Bank Lite', slug: 'mobile-bank-lite' };
const romashkaRef = { id: '12', name: 'Romashka site', slug: 'romashka-site' };
const warehouseRef = { id: '13', name: 'Warehouse Pro', slug: 'warehouse-pro' };
const portalRef = { id: '14', name: 'Internal portal', slug: 'internal-portal' };

function projectRow(
  ref: { id: string; name: string; slug: string },
  teams: { id: string; name: string }[],
  activeChanges: number,
  openLinks: number,
  lastUploadAt: string | null,
) {
  return {
    ...ref,
    archived: false,
    archivedAt: null,
    createdAt: '2026-12-02T09:00:00+00:00',
    owner: anna,
    teams,
    activeChanges,
    openLinks,
    lastUploadAt,
  };
}

export const adminProjects = {
  projects: [
    projectRow(portalRef, [], 1, 0, '2026-12-02T10:00:00+00:00'),
    projectRow(lumenRef, [billing, mobile], 3, 2, '2026-11-20T10:00:00+00:00'),
    projectRow(mobileBankRef, [mobile], 2, 0, null),
    projectRow(romashkaRef, [billing], 1, 1, '2026-11-28T10:00:00+00:00'),
    projectRow(warehouseRef, [warehouse], 1, 1, '2026-11-25T10:00:00+00:00'),
  ],
};

function viewer(
  p: { id: string; name: string; email: string },
  role: 'admin' | 'developer',
  reasons: Partial<{ owner: boolean; member: boolean; administrator: boolean; teams: string[] }>,
) {
  return {
    ...p,
    role,
    reasons: { owner: false, member: false, administrator: false, teams: [], ...reasons },
  };
}

function link(
  id: string,
  name: string,
  author: { id: string; name: string; email: string },
  open: boolean,
  questions: number,
  sent: number,
) {
  return {
    id,
    name,
    project: lumenRef,
    change: 'add-invoice-export',
    author,
    open,
    closeReason: open ? null : 'manual',
    questions,
    sent,
  };
}

/** Lumen CRM, open to Billing and Mobile (or to `teams`), seen by `extraViewers` too. */
export function lumenPage(teams = [billing, mobile], extraViewers: ReturnType<typeof viewer>[] = []) {
  return {
    project: {
      ...projectRow(lumenRef, teams, 3, 2, '2026-11-20T10:00:00+00:00'),
      members: [igor],
      token: { masked: '…a71c', last4: 'a71c' },
      whoSees: [
        viewer(anna, 'developer', { owner: true, teams: ['Billing', 'Mobile'] }),
        viewer(igor, 'developer', { member: true, teams: ['Billing'] }),
        viewer(maria, 'developer', { teams: ['Mobile'] }),
        viewer(oleg, 'admin', { administrator: true }),
        viewer(pavel, 'admin', { administrator: true, teams: ['Billing'] }),
        ...extraViewers,
      ],
      links: [
        link('50', 'Invoice export: details', anna, true, 7, 5),
        link('51', 'VAT rates', igor, true, 3, 0),
        link('52', 'Draft questions', anna, false, 2, 0),
      ],
    },
  };
}

export const dmitryViaWarehouse = viewer(dmitry, 'developer', { teams: ['Warehouse'] });

function linkRow(
  id: string,
  name: string,
  project: { id: string; name: string; slug: string },
  change: string,
  teams: { id: string; name: string }[],
  author: { id: string; name: string; email: string } | null,
  open: boolean,
  sent: number,
  questions: number,
  noAccess = false,
) {
  return {
    id,
    name,
    project,
    projectArchived: false,
    change,
    changePath: `/p/${project.slug}/changes/${change}`,
    teams,
    author: author ? { ...author, noAccess } : null,
    status: open ? 'open' : 'closed',
    open,
    closeReason: open ? null : 'manual',
    createdAt: '2026-12-14T14:40:00+00:00',
    expiresAt: '2026-12-21T14:40:00+00:00',
    closedAt: open ? null : '2026-12-15T10:00:00+00:00',
    questions,
    sent,
    url: `http://hub.test/l/token-${id}`,
  };
}

export const links = {
  invoice: linkRow('50', 'Invoice export: details', lumenRef, 'add-invoice-export', [billing, mobile], anna, true, 5, 7),
  vat: linkRow('51', 'VAT rates', lumenRef, 'fix-vat-rounding', [billing, mobile], igor, true, 0, 3),
  onboarding: linkRow('53', 'Onboarding: texts', mobileBankRef, 'onboarding-v2', [mobile], maria, false, 6, 6),
  stock: linkRow('54', 'Stock report', warehouseRef, 'stock-report', [warehouse], dmitry, true, 2, 4),
  landing: linkRow('55', 'Landing texts', romashkaRef, 'landing-copy', [billing], elena, true, 1, 5, true),
  draft: linkRow('52', 'Draft questions', lumenRef, 'add-invoice-export', [billing, mobile], anna, false, 0, 2),
  staff: linkRow('56', 'Staff rights', portalRef, 'staff-roles', [], pavel, true, 3, 3),
};

const allTeams = [billing, mobile, warehouse];

export function linksPage(
  rows: ReturnType<typeof linkRow>[],
  filters: Partial<{
    team: { id: string; name: string } | null;
    onlyOpen: boolean;
    author: { id: string; name: string; email: string } | null;
    project: { id: string; name: string; slug: string } | null;
  }> = {},
) {
  return {
    links: rows,
    teams: allTeams,
    filters: { team: null, onlyOpen: false, author: null, project: null, ...filters },
  };
}

export const projectRefs = { lumen: lumenRef, romashka: romashkaRef, portal: portalRef };

type Actor = { kind: 'user' | 'client' | 'hub'; id: string | null; name: string | null };
const by = (p: { id: string; name: string }): Actor => ({ kind: 'user', id: p.id, name: p.name });
export const client: Actor = { kind: 'client', id: null, name: 'Client by link' };
export const hub: Actor = { kind: 'hub', id: null, name: 'Hub' };

let nextEvent = 100;
export function auditEvent(
  at: string,
  actor: Actor | { id: string; name: string },
  kind: string,
  params: Record<string, unknown>,
  teams: { id: string; name: string }[],
  text = `${kind} (reference)`,
) {
  nextEvent += 1;
  return {
    id: String(nextEvent),
    at,
    actor: 'kind' in actor ? actor : by(actor),
    kind,
    params,
    text,
    teams,
  };
}

export function auditPage(events: ReturnType<typeof auditEvent>[], team: { id: string; name: string } | null = null) {
  return { events, teams: allTeams, filters: { team } };
}
