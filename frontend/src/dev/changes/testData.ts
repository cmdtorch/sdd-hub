/** Test data of the change pages: project Lumen CRM, change add-invoice-export with 11 questions and one open link. */
import type { ChangeList, ChangePageData, ChangeRow, FileView, LinkView, QuestionView } from './api';

export const anna = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev', role: 'developer' };

export const lumen = {
  id: '1',
  name: 'Lumen CRM',
  slug: 'lumen-crm',
  archived: false,
  archivedAt: null,
  createdAt: '2026-12-02T10:00:00+00:00',
  activeChanges: 3,
  unanswered: 6,
  lastUploadAt: null,
  owner: { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' },
  members: [] as Array<{ id: string; name: string; email: string }>,
  token: { masked: '…3f9a', last4: '3f9a' },
  canManageMembers: true,
  canCreateLinks: true,
};

/** A local date-time as ISO, so the page shows exactly these hours in any time zone. */
export function local(year: number, month: number, day: number, hours = 12, minutes = 0): string {
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

export function changeRow(name: string, overrides: Partial<ChangeRow> = {}): ChangeRow {
  return {
    id: name,
    name,
    branch: `feature/${name}`,
    status: 'active',
    archived: false,
    unanswered: 0,
    links: { open: 0, closed: 0 },
    lastUploadAt: local(2026, 12, 10),
    path: `/p/lumen-crm/changes/${name}`,
    ...overrides,
  };
}

export const activeChanges: ChangeRow[] = [
  changeRow('add-invoice-export', { branch: 'feature/invoice-export', unanswered: 4, links: { open: 1, closed: 1 } }),
  changeRow('fix-vat-rounding', { branch: 'fix/vat-rounding', unanswered: 2, links: { open: 1, closed: 0 } }),
  changeRow('client-roles', { branch: 'feature/client-roles' }),
];

export const archivedChanges: ChangeRow[] = [
  changeRow('old-import', { status: 'archived', archived: true }),
  changeRow('legacy-reports', { status: 'archived', archived: true }),
];

export function changeList(status: ChangeList['status']): ChangeList {
  const changes =
    status === 'active' ? activeChanges : status === 'archived' ? archivedChanges : [...activeChanges, ...archivedChanges];
  return { status, tabs: { active: 3, archived: 2, all: 5 }, changes };
}

export function question(number: number, overrides: Partial<QuestionView> = {}): QuestionView {
  return {
    number,
    round: 'Main',
    followUpOf: [],
    text: `Question ${number}?`,
    why: null,
    multiple: false,
    recommended: null,
    options: [
      { letter: 'A', text: 'Yes', marks: [] },
      { letter: 'B', text: 'No', marks: [] },
    ],
    repositoryAnswer: null,
    clientAnswer: null,
    status: 'no_answer',
    answered: false,
    openLink: null,
    ...overrides,
  };
}

const details = { id: 'l1', name: 'Invoice export: details' };

export const questions: QuestionView[] = [
  question(1, {
    text: 'Which accounting format suits you for the invoice export?',
    why: 'The format decides whether accounting loads the file into 1C without manual edits.',
    options: [
      { letter: 'A', text: 'PDF — documents ready to print', marks: [] },
      { letter: 'B', text: 'Excel (XLSX)', marks: [] },
      { letter: 'C', text: 'CSV for 1C', marks: ['recommended', 'client'] },
    ],
    clientAnswer: { letters: ['C'], other: null, note: null, sentAt: local(2026, 12, 12, 15, 10), link: details },
    status: 'answered_by_client',
    answered: true,
    openLink: details,
  }),
  question(2, { status: 'answered_by_client', answered: true, clientAnswer: { letters: ['A'], other: null, note: null, sentAt: local(2026, 12, 12, 15, 10), link: details }, openLink: details }),
  question(3, {
    text: 'How often do you need the export?',
    repositoryAnswer: 'B — monthly',
    options: [
      { letter: 'A', text: 'Only by hand', marks: [] },
      { letter: 'B', text: 'Monthly', marks: ['repository'] },
    ],
    status: 'awaiting_confirmation',
    answered: true,
    openLink: details,
  }),
  question(4, { round: 'Technical', followUpOf: [1], status: 'answered_by_client', answered: true, clientAnswer: { letters: ['B'], other: null, note: null, sentAt: local(2026, 12, 12, 15, 10), link: details }, openLink: details }),
  question(5, {
    round: 'Technical',
    text: 'How to show amounts in dollars and euros?',
    options: [
      { letter: 'A', text: 'In the original currency', marks: [] },
      { letter: 'B', text: 'Convert at the central bank rate', marks: ['client'] },
    ],
    clientAnswer: {
      letters: ['B'],
      other: null,
      note: 'If the invoice is paid, use the payment date rate',
      sentAt: local(2026, 12, 12, 15, 10),
      link: details,
    },
    status: 'answered_by_client',
    answered: true,
    openLink: details,
  }),
  question(6, { round: 'Apply', followUpOf: [1, 2], status: 'answered_by_client', answered: true, clientAnswer: { letters: ['A'], other: null, note: null, sentAt: local(2026, 12, 12, 15, 10), link: details }, openLink: details }),
  question(7, { round: 'Apply', text: 'When can you look at the first version?', status: 'awaiting_client', openLink: details }),
  question(8, { round: 'Technical', text: 'Keep the export history?', repositoryAnswer: 'A — 12 months', status: 'answer_in_repository', answered: true }),
  question(9, { text: 'Do you need your logo in the PDF?' }),
  question(10, { round: 'Technical', text: 'How many invoices a month at most?' }),
  question(11, { round: 'Apply', followUpOf: [9], text: 'Where to put the logo?' }),
];

export const openLink: LinkView = {
  id: 'l1',
  name: 'Invoice export: details',
  status: 'open',
  closeReason: null,
  createdAt: local(2026, 12, 12, 10, 0),
  expiresAt: local(2026, 12, 19, 10, 0),
  closedAt: null,
  questions: [1, 2, 3, 4, 5, 6, 7],
  sent: 5,
  total: 7,
  lastSentAt: local(2026, 12, 12, 15, 10),
  attachments: 3,
  url: 'https://hub.lumen.dev/l/7f3kQ9xW2mA8',
  author: { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' },
};

export const closedLink: LinkView = {
  ...openLink,
  id: 'l0',
  name: 'Questions draft',
  status: 'closed',
  closeReason: 'manual',
  createdAt: local(2026, 11, 30, 10, 0),
  expiresAt: local(2026, 12, 7, 10, 0),
  closedAt: local(2026, 12, 2, 10, 0),
  questions: [9, 10],
  sent: 0,
  total: 2,
  lastSentAt: null,
  attachments: 0,
  url: 'https://hub.lumen.dev/l/oldoldold',
};

export function file(path: string, overrides: Partial<FileView> = {}): FileView {
  return {
    path,
    size: 4096,
    sha256: path,
    type: path.split('.').pop() ?? '',
    kind: 'markdown',
    service: !path.startsWith('sources/'),
    uploaded: true,
    links: [],
    ...overrides,
  };
}

export const files: FileView[] = [
  file('proposal.md'),
  file('sources/Export mockup.pdf', { kind: 'pdf', type: 'pdf', size: 245760, links: [{ ...details, open: true }] }),
  file('sources/Roles.md', { size: 2048, links: [{ ...details, open: true }] }),
  file('sources/ui/Invoice sample.png', { kind: 'image', type: 'png', size: 215040, uploaded: false }),
];

/** The change page of add-invoice-export, uploaded 5 minutes before `now`. */
export function changePage(overrides: Partial<ChangePageData> = {}, filter: ChangePageData['filter'] = 'all'): ChangePageData {
  const shown =
    filter === 'answered' ? questions.filter((q) => q.answered) : filter === 'unanswered' ? questions.filter((q) => !q.answered) : questions;
  return {
    change: {
      id: '10',
      name: 'add-invoice-export',
      branch: 'feature/invoice-export',
      status: 'active',
      archived: false,
      archivedAt: null,
      schema: 'clarify',
      kitVersion: '0.10.0',
      lastUploadAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      codingStarted: false,
      codingStartedAt: null,
      projectArchived: false,
      canCreateLinks: true,
      path: '/p/lumen-crm/changes/add-invoice-export',
    },
    project: { id: '1', name: 'Lumen CRM', slug: 'lumen-crm' },
    counters: { total: 11, answered: 7, unanswered: 4, awaitingClient: 2 },
    filter,
    filters: { all: 11, unanswered: 4, answered: 7 },
    questions: shown,
    states: { staleUploadDays: null, noQuestions: false, allAnswered: false },
    links: [openLink, closedLink],
    files,
    ...overrides,
  };
}

export const CHANGE_URL = '/api/web/projects/lumen-crm/changes/add-invoice-export';
