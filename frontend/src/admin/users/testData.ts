/** Answers of the admin users and teams API used by the component tests (shapes of backend/hub/users and hub/teams). */

export const oleg = { id: 'u0', name: 'Oleg Smirnov', email: 'oleg@lumen.dev', role: 'admin' };
export const pavelMe = { id: 'u6', name: 'Pavel Zaitsev', email: 'pavel@lumen.dev', role: 'admin' };

export const billing = { id: '1', name: 'Billing' };
export const mobile = { id: '2', name: 'Mobile' };
export const warehouse = { id: '3', name: 'Warehouse' };
export const contractors = { id: '4', name: 'Contractors' };

const lumen = { id: '10', name: 'Lumen CRM', slug: 'lumen-crm', archived: false };
const mobileBank = { id: '11', name: 'Mobile Bank Lite', slug: 'mobile-bank-lite', archived: false };
const romashka = { id: '12', name: 'Romashka site', slug: 'romashka-site', archived: false };
const warehousePro = { id: '13', name: 'Warehouse Pro', slug: 'warehouse-pro', archived: false };
const portal = { id: '14', name: 'Internal portal', slug: 'internal-portal', archived: false };
export const projects = { lumen, mobileBank, romashka, warehousePro, portal };

function row(
  id: string,
  name: string,
  email: string,
  role: 'admin' | 'developer',
  teams: { id: string; name: string }[],
  count: number,
  lastSignInAt: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    name,
    email,
    role,
    access: 'open',
    configuredAdmin: false,
    teams,
    projects: { all: role === 'admin', count },
    createdAt: '2026-12-02T09:00:00+00:00',
    lastSignInAt,
    ...extra,
  };
}

export const usersList = {
  users: [
    row('u0', 'Oleg Smirnov', 'oleg@lumen.dev', 'admin', [], 5, '2026-12-17T15:02:00+00:00', { configuredAdmin: true }),
    row('u1', 'Anna Petrova', 'anna@lumen.dev', 'developer', [billing, mobile], 3, '2026-12-17T14:40:00+00:00'),
    row('u2', 'Igor Volkov', 'igor@lumen.dev', 'developer', [billing], 2, '2026-12-16T10:00:00+00:00'),
    row('u5', 'Elena Sokolova', 'elena@lumen.dev', 'developer', [], 0, '2026-12-09T10:00:00+00:00'),
    row('u6', 'Pavel Zaitsev', 'pavel@lumen.dev', 'admin', [billing], 5, null),
  ],
  noProjectUsers: [{ id: 'u5', name: 'Elena Sokolova', email: 'elena@lumen.dev' }],
  canManageRoles: true,
};

const via = (teams: string[], owner = false, member = false) => ({ teams, owner, member });

export function annaPage(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    name: 'Anna Petrova',
    email: 'anna@lumen.dev',
    role: 'developer',
    access: 'open',
    configuredAdmin: false,
    createdAt: '2026-12-02T09:00:00+00:00',
    lastSignInAt: '2026-12-17T14:40:00+00:00',
    teams: [billing, mobile],
    projects: {
      all: false,
      items: [
        { ...lumen, via: via(['Billing', 'Mobile']) },
        { ...mobileBank, via: via(['Mobile']) },
        { ...romashka, via: via(['Billing']) },
      ],
    },
    links: [
      {
        id: '50',
        name: 'Invoice export: clarifications',
        project: { id: '10', name: 'Lumen CRM', slug: 'lumen-crm' },
        change: 'invoice-export',
        open: true,
        closeReason: null,
        questions: 7,
        sent: 5,
      },
    ],
    can: { changeRole: true, editTeams: true, closeAccess: true },
    ...overrides,
  };
}

function person(id: string, name: string, email: string, role = 'developer') {
  return { id, name, email, role, access: 'open' };
}

export const people = {
  anna: person('u1', 'Anna Petrova', 'anna@lumen.dev'),
  igor: person('u2', 'Igor Volkov', 'igor@lumen.dev'),
  maria: person('u4', 'Maria Kim', 'maria@lumen.dev'),
  pavel: person('u6', 'Pavel Zaitsev', 'pavel@lumen.dev', 'admin'),
};

function team(t: { id: string; name: string }, members: ReturnType<typeof person>[], teamProjects: (typeof lumen)[]) {
  return {
    ...t,
    createdAt: '2026-12-01T09:00:00+00:00',
    memberCount: members.length,
    projectCount: teamProjects.length,
    members,
    projects: teamProjects,
  };
}

export const teamsList = {
  teams: [
    team(billing, [people.anna, people.igor, people.pavel], [lumen, romashka]),
    team(mobile, [people.anna, people.maria], [mobileBank, lumen]),
    team(warehouse, [people.maria], [warehousePro]),
  ],
  projectsWithoutTeams: [portal],
};

export function billingPage(members = [people.anna, people.igor, people.pavel], name = 'Billing') {
  const otherTeams: Record<string, { id: string; name: string }[]> = { u1: [mobile], u4: [mobile, warehouse] };
  return {
    team: {
      ...team({ id: '1', name }, members, [lumen, romashka]),
      members: members.map((m) => ({ ...m, otherTeams: otherTeams[m.id] ?? [] })),
    },
  };
}
