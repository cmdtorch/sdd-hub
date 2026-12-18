/**
 * Test data of the client link page: a link of 7 questions (single, multiple, Other, the team
 * answer "C", a recommendation, a team answer without letters) and a stateful fake of
 * `/api/client/{token}` that follows the backend rules (backend/hub/client/router.py, rules.py).
 */
import { vi } from 'vitest';
import { mockFetch } from '../test/mockFetch';
import type { ClientAnswer, ClientOption, ClientPage, ClientQuestion, TeamAnswer } from './api';

export const TOKEN = 'tok3n';

export interface FakeQuestion {
  number: number;
  round: string;
  text: string;
  why: string | null;
  multiple: boolean;
  options: ClientOption[];
  teamAnswer: TeamAnswer | null;
  draft: ClientAnswer | null;
  sent: (ClientAnswer & { sentAt: string }) | null;
}

export interface FakeLink {
  projectName: string;
  name: string;
  author: string | null;
  createdAt: string;
  expiresAt: string;
  status: 'open' | 'closed';
  closedAt?: string | null;
  closeReason?: ClientPage['link']['closeReason'];
  closedBy?: string | null;
  materials: ClientPage['materials'];
  questions: FakeQuestion[];
}

const opts = (...pairs: [string, string][]): ClientOption[] => pairs.map(([letter, text]) => ({ letter, text }));

export function sevenQuestions(): FakeQuestion[] {
  const base = { why: null, teamAnswer: null, draft: null, sent: null, multiple: false, round: 'Main' };
  return [
    {
      ...base,
      number: 1,
      text: 'In which format does your accounting want the invoice export?',
      options: opts(['A', '1C'], ['B', 'Excel'], ['C', 'CSV'], ['X', 'Other']),
    },
    {
      ...base,
      number: 2,
      multiple: true,
      text: 'Who in your company should be able to export invoices?',
      why: 'The export holds amounts and client details, so access is better limited.',
      options: opts(
        ['A', 'Account owner'],
        ['B', 'Accountant'],
        ['C', 'Sales managers'],
        ['D', 'External auditor'],
        ['X', 'Other'],
      ),
    },
    {
      ...base,
      number: 3,
      text: 'How often do you need the export?',
      options: opts(['A', 'Only by hand'], ['B', 'Monthly by email'], ['C', 'By hand and monthly']),
      teamAnswer: { text: 'C', letters: ['C'], other: null },
    },
    {
      ...base,
      number: 4,
      round: 'Technical',
      text: 'Which invoice statuses go into the export?',
      options: opts(['A', 'Paid only'], ['B', 'Paid and issued'], ['C', 'All']),
    },
    {
      ...base,
      number: 5,
      round: 'Apply',
      multiple: true,
      text: 'Who approves the export?',
      options: opts(['A', 'Account owner'], ['B', 'Accountant'], ['X', 'Other']),
      teamAnswer: { text: 'A, X — finance director', letters: ['A', 'X'], other: 'finance director' },
    },
    {
      ...base,
      number: 6,
      text: 'Who checks the export before it is sent?',
      options: opts(['A', 'Accountant'], ['B', 'Nobody']),
      teamAnswer: { text: 'depends on the accountant', letters: [], other: null },
    },
    {
      ...base,
      number: 7,
      text: 'Should cancelled invoices be exported?',
      options: opts(['A', 'Yes'], ['B', 'No']),
    },
  ];
}

export function makeLink(overrides: Partial<FakeLink> = {}): FakeLink {
  return {
    projectName: 'Lumen CRM',
    name: 'Invoice export: details',
    author: 'Anna Petrova',
    createdAt: '2026-12-12T12:00:00+00:00',
    expiresAt: '2026-12-19T12:00:00+00:00',
    status: 'open',
    materials: [
      {
        path: 'sources/Roles.md',
        name: 'Roles.md',
        type: 'md',
        kind: 'markdown',
        size: 2048,
        url: `/api/client/${TOKEN}/files/sources/Roles.md`,
      },
    ],
    questions: sevenQuestions(),
    ...overrides,
  };
}

export function question(link: FakeLink, number: number): FakeQuestion {
  const found = link.questions.find((q) => q.number === number);
  if (!found) throw new Error(`no question ${number}`);
  return found;
}

function complete(answer: ClientAnswer | null): boolean {
  return !!answer && answer.letters.length > 0 && (!answer.letters.includes('X') || !!answer.other);
}

const SENT_AT = '2026-12-14T10:00:00+00:00';

/** Marks questions as sent (the client has sent once). */
export function sendAnswers(link: FakeLink, answers: Record<number, string[]>) {
  for (const [number, letters] of Object.entries(answers)) {
    question(link, Number(number)).sent = { letters, other: null, note: null, sentAt: SENT_AT };
  }
}

/** The page payload of `GET /api/client/{token}`, computed like `read_models.link_page`. */
export function pageOf(link: FakeLink): ClientPage {
  const open = link.status === 'open';
  const cards: ClientQuestion[] = link.questions.map((q, index) => {
    const draft = open ? q.draft : null;
    let state: ClientQuestion['state'];
    if (q.sent) state = 'sent';
    else if (complete(draft)) state = 'answered';
    else if (open && !draft && q.teamAnswer && q.teamAnswer.letters.length > 0) state = 'awaiting_confirmation';
    else state = 'unanswered';
    const roundKind = q.round === 'Main' ? 'general' : q.round === 'Technical' ? 'technical' : 'clarification';
    return {
      number: q.number,
      position: index + 1,
      round: q.round,
      roundKind,
      text: q.text,
      why: q.why,
      multiple: q.multiple,
      options: q.options,
      teamAnswer: q.teamAnswer,
      draft,
      sent: q.sent,
      answered: state === 'sent' || state === 'answered',
      state,
    };
  });
  const total = cards.length;
  const answered = cards.filter((c) => c.answered).length;
  const awaiting = cards.filter((c) => c.state === 'awaiting_confirmation').length;
  return {
    project: { name: link.projectName },
    link: {
      name: link.name,
      status: link.status,
      author: link.author ? { name: link.author } : null,
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
      closedAt: link.closedAt ?? null,
      closeReason: link.closeReason ?? null,
      closedBy: link.closedBy ? { name: link.closedBy } : null,
      sentOnce: cards.some((c) => c.sent !== null),
    },
    progress: {
      total,
      answered,
      sent: cards.filter((c) => c.sent !== null).length,
      unanswered: total - answered - awaiting,
      awaitingConfirmation: awaiting,
      minutes: total,
      continueFrom: cards.find((c) => !c.answered)?.number ?? null,
    },
    materials: open ? link.materials : [],
    questions: cards,
  };
}

export interface PutCall {
  number: number;
  body: { letters: string[]; other?: string | null; note?: string | null };
}

/** Closes the link the way the Hub does (`links_lifetime.close_link`). */
export function closeLink(
  link: FakeLink,
  reason: NonNullable<ClientPage['link']['closeReason']>,
  closedAt = '2026-12-18T09:00:00+00:00',
  closedBy: string | null = null,
) {
  link.status = 'closed';
  link.closeReason = reason;
  link.closedAt = closedAt;
  link.closedBy = closedBy;
}

type Routes = Parameters<typeof mockFetch>[0];

/**
 * Serves the link with mockFetch; PUT follows the draft / send-at-once rules and POST send sends
 * every complete draft (router.py `send_answers`). Returns the PUT and send calls.
 */
export function serveLink(link: FakeLink, token = TOKEN) {
  const puts: PutCall[] = [];
  const sends: number[] = [];
  const base = `/api/client/${token}`;
  const routes: Routes = {
    [`GET ${base}`]: () => ({ body: pageOf(link) }),
    [`POST ${base}/send`]: () => {
      sends.push(sends.length + 1);
      if (link.status !== 'open') return { status: 409, body: { error: { code: 'link_closed', message: 'Answers closed' } } };
      const ready = link.questions.filter((q) => complete(q.draft));
      if (!ready.length && !link.questions.some((q) => q.sent)) {
        return { status: 422, body: { error: { code: 'nothing_to_send', message: 'Answer at least one question to send' } } };
      }
      for (const q of ready) {
        q.sent = { ...(q.draft as ClientAnswer), sentAt: SENT_AT };
        q.draft = null;
      }
      return { body: pageOf(link) };
    },
  };
  for (const q of link.questions) {
    routes[`PUT ${base}/questions/${q.number}/answer`] = (init) => {
      const body = JSON.parse(String(init?.body)) as PutCall['body'];
      puts.push({ number: q.number, body });
      if (link.status !== 'open') return { status: 409, body: { error: { code: 'link_closed', message: 'Answers closed' } } };
      const letters = q.options.map((o) => o.letter).filter((l) => body.letters.includes(l));
      const other = letters.includes('X') ? body.other?.trim() || null : null;
      const note = body.note?.trim() || null;
      const choice: ClientAnswer = { letters, other, note };
      const sentOnce = link.questions.some((x) => x.sent);
      if (!sentOnce) {
        q.draft = letters.length || other || note ? choice : null;
      } else if (complete(choice)) {
        q.sent = { ...choice, sentAt: SENT_AT };
        q.draft = null;
      } else if (q.sent) {
        return {
          status: 422,
          body: { error: { code: 'answer_required', message: 'A sent answer can be changed but not removed', field: 'letters' } },
        };
      } else {
        q.draft = choice;
      }
      return { body: pageOf(link) };
    };
  }
  const fetchMock = mockFetch(routes);
  return { puts, sends, fetchMock };
}

/**
 * Adds raw file bodies (`/api/client/{token}/files/{path}`) to the fetch served by `serveLink`;
 * call it after `serveLink`. Returns the requested file paths.
 */
export function serveFiles(files: Record<string, { body: string; type: string }>) {
  const inner = globalThis.fetch;
  const requested: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const path = url.replace(/^https?:\/\/[^/]+/, '');
      const file = files[path];
      if (!file) return inner(input, init);
      requested.push(path);
      return new Response(file.body, { status: 200, headers: { 'Content-Type': file.type } });
    }),
  );
  return requested;
}
