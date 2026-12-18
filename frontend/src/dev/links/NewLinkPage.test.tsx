import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { mockFetch } from '../../test/mockFetch';
import { renderWithProviders } from '../../test/renderApp';
import { anna, CHANGE_URL, changePage, local, openLink } from '../changes/testData';
import type { FormQuestion, NewLinkForm } from './api';

function Location() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

function open(languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path: '/p/lumen-crm/changes/add-invoice-export/links/new', languages },
  );
}

const FORM_URL = `${CHANGE_URL}/links/new`;
const LINKS_URL = `${CHANGE_URL}/links`;
const details = { id: 'l1', name: 'Invoice export: details' };

function formQuestion(number: number, overrides: Partial<FormQuestion> = {}): FormQuestion {
  return { number, round: 'Main', followUpOf: [], text: `Question ${number}?`, multiple: false, teamAnswer: null, clientAnswered: false, locked: null, ...overrides };
}

const lockedOnLink = (number: number, clientAnswered = true) =>
  formQuestion(number, {
    clientAnswered,
    locked: { reason: 'open_link', link: details, message: 'Unavailable: already in open link «Invoice export: details»' },
  });

function form(overrides: Partial<NewLinkForm> = {}): NewLinkForm {
  return {
    change: { id: '10', name: 'add-invoice-export', path: '/p/lumen-crm/changes/add-invoice-export', archived: false, codingStarted: false, canCreateLinks: true },
    project: { id: '1', name: 'Lumen CRM', slug: 'lumen-crm' },
    author: { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev' },
    lifetimeDays: 7,
    expiresAt: local(2026, 12, 24, 12, 0),
    questions: [
      lockedOnLink(1),
      lockedOnLink(2),
      lockedOnLink(3, false),
      lockedOnLink(4),
      lockedOnLink(5),
      lockedOnLink(6),
      lockedOnLink(7, false),
      formQuestion(8, { round: 'Technical', text: 'Keep the export history?', teamAnswer: 'A — 12 months' }),
      formQuestion(9, { text: 'Do you need your logo in the PDF?' }),
      formQuestion(10, { round: 'Technical', text: 'How many invoices a month at most?' }),
      formQuestion(11, { round: 'Apply', followUpOf: [9], text: 'Where to put the logo?' }),
    ],
    files: [
      { path: 'sources/Export mockup.pdf', size: 245760, type: 'pdf', kind: 'pdf' },
      { path: 'sources/ui/1C settings.png', size: 184320, type: 'png', kind: 'image' },
    ],
    ...overrides,
  };
}

type FetchMock = ReturnType<typeof mockFetch>;

function posts(fetchMock: FetchMock) {
  return fetchMock.mock.calls.filter(([input, init]) => init?.method === 'POST' && String(input) === LINKS_URL);
}

function routes(data: NewLinkForm = form()) {
  return {
    'GET /api/web/me': { body: anna },
    [`GET ${FORM_URL}`]: { body: data },
    [`GET ${CHANGE_URL}?filter=all`]: { body: changePage() },
  };
}

function checkbox(number: number) {
  return screen.getByRole('checkbox', { name: new RegExp(`^Q${number} `) });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dev-new-link: creating a link', () => {
  // @scenario client-links :: Link created
  it('creates "Logo and export size" with questions 9, 10 and 11 and lists it on the change page', async () => {
    const user = userEvent.setup();
    const created = { ...openLink, id: 'l3', name: 'Logo and export size', questions: [9, 10, 11], sent: 0, total: 3, lastSentAt: null, attachments: 0, expiresAt: local(2026, 12, 24, 12, 0), url: 'https://hub.lumen.dev/l/n3wT0k3n' };
    let done = false;
    const fetchMock = mockFetch({
      ...routes(),
      [`POST ${LINKS_URL}`]: () => {
        done = true;
        return { status: 201, body: { link: created } };
      },
      [`GET ${CHANGE_URL}?filter=all`]: () => ({ body: done ? changePage({ links: [created, openLink] }) : changePage() }),
    });
    open();

    await user.type(await screen.findByRole('textbox', { name: 'Link name' }), 'Logo and export size');
    await user.click(checkbox(9));
    await user.click(checkbox(10));
    await user.click(checkbox(11));
    await user.click(screen.getByRole('button', { name: 'Create link' }));

    expect(await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/p\/lumen-crm\/changes\/add-invoice-export$/);
    const sent = posts(fetchMock);
    expect(sent).toHaveLength(1);
    expect(JSON.parse(String(sent[0][1]?.body))).toEqual({ name: 'Logo and export size', questions: [9, 10, 11], files: [] });
    const link = await screen.findByRole('article', { name: 'Logo and export size' });
    expect(within(link).getByText('Sent 0 of 3')).toBeInTheDocument();
    expect(within(link).getByText('until 24 Dec')).toBeInTheDocument();
    expect(within(link).getByText('https://hub.lumen.dev/l/n3wT0k3n')).toBeInTheDocument();
  });

  // @scenario client-links :: Name required
  it('shows "Enter a link name" for an empty name and creates nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    await screen.findByRole('textbox', { name: 'Link name' });
    await user.click(checkbox(9));

    await user.click(screen.getByRole('button', { name: 'Create link' }));

    expect(screen.getByText('Enter a link name')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Link name' })).toHaveAttribute('aria-invalid', 'true');
    expect(posts(fetchMock)).toHaveLength(0);
  });

  // @scenario client-links :: Question required
  it('shows "Choose at least one question" when no question is ticked and creates nothing', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    await user.type(await screen.findByRole('textbox', { name: 'Link name' }), 'Logo');

    await user.click(screen.getByRole('button', { name: 'Create link' }));

    expect(screen.getByText('Choose at least one question')).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  // @scenario client-links :: Only sources files offered
  it('offers only the sources/ files the form lists as attachments', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch({ ...routes(), [`POST ${LINKS_URL}`]: { status: 201, body: { link: openLink } } });
    open();
    const attachments = await screen.findByRole('region', { name: /Attachments for client/ });
    const offered = within(attachments).getAllByRole('checkbox').map((box) => box.getAttribute('value'));
    expect(offered).toEqual(['sources/Export mockup.pdf', 'sources/ui/1C settings.png']);
    expect(screen.queryByText('proposal.md')).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Link name' }), 'Mockup');
    await user.click(checkbox(9));
    await user.click(within(attachments).getByRole('checkbox', { name: /sources\/Export mockup\.pdf/ }));
    await user.click(screen.getByRole('button', { name: 'Create link' }));

    expect(JSON.parse(String(posts(fetchMock)[0][1]?.body)).files).toEqual(['sources/Export mockup.pdf']);
  });

  // @scenario client-links :: Summary of what the client sees
  it('the "Client will see" panel shows the name, the author, "3 questions · ≈ 3 min", "Attachments: 1" and the open-until date', async () => {
    const user = userEvent.setup();
    mockFetch(routes());
    open();
    await user.type(await screen.findByRole('textbox', { name: 'Link name' }), 'Logo and export size');
    await user.click(checkbox(9));
    await user.click(checkbox(10));
    await user.click(checkbox(11));
    await user.click(screen.getByRole('checkbox', { name: /sources\/Export mockup\.pdf/ }));

    const preview = screen.getByRole('complementary', { name: 'Client will see' });
    expect(within(preview).getByText('Logo and export size')).toBeInTheDocument();
    expect(within(preview).getByText('Sent by Anna Petrova')).toBeInTheDocument();
    expect(within(preview).getByText('3 questions · ≈ 3 min')).toBeInTheDocument();
    expect(within(preview).getByText('Attachments: 1')).toBeInTheDocument();
    expect(within(preview).getByText('Open 7 days — until 24 December')).toBeInTheDocument();
    expect(screen.getByText(/chosen 3 of 4 available/)).toBeInTheDocument();
  });

  // @scenario client-links :: Cancel creating a link
  it('"Cancel" opens the change page and creates no link', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(routes());
    open();
    await user.type(await screen.findByRole('textbox', { name: 'Link name' }), 'Logo');
    await user.click(checkbox(9));

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/p\/lumen-crm\/changes\/add-invoice-export$/);
    expect(await screen.findByRole('heading', { level: 1, name: /add-invoice-export/ })).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  // @scenario client-links :: No link on an archived change
  it('offers no "Create link" on an archived change', async () => {
    const data = form();
    mockFetch(routes({ ...data, change: { ...data.change, archived: true, canCreateLinks: false } }));
    open();
    expect(await screen.findByText('Links cannot be created: the change or its project is archived.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create link' })).not.toBeInTheDocument();
  });

  it('shows the refusal of the server when a question was taken meanwhile', async () => {
    const user = userEvent.setup();
    mockFetch({
      ...routes(),
      [`POST ${LINKS_URL}`]: { status: 409, body: { error: { code: 'question_locked', message: 'Question 9: taken' } } },
    });
    open();
    await user.type(await screen.findByRole('textbox', { name: 'Link name' }), 'Logo');
    await user.click(checkbox(9));
    await user.click(screen.getByRole('button', { name: 'Create link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A chosen question is already in another open link. Reload the form.');
  });
});

describe('dev-new-link: locked questions', () => {
  // @scenario client-links :: Locked question shown
  it('shows question 1 locked with "Unavailable: already in open link «Invoice export: details»"', async () => {
    mockFetch(routes());
    open();
    await screen.findByRole('textbox', { name: 'Link name' });
    expect(checkbox(1)).toBeDisabled();
    const row = checkbox(1).closest('li')!;
    expect(within(row).getByText('Unavailable: already in open link «Invoice export: details»')).toBeInTheDocument();
    expect(within(row).getByText('· client answered')).toBeInTheDocument();
    expect(checkbox(9)).toBeEnabled();
    expect(screen.getByRole('note')).toHaveTextContent(
      'A question can be in only one open link. Questions of the link «Invoice export: details» become available when you close it.',
    );
  });

  // @scenario change-tracking :: Answer sent before coding stays locked
  it('shows question 2 locked with "Unavailable: answered before coding started"', async () => {
    const data = form();
    data.questions[1] = formQuestion(2, {
      clientAnswered: true,
      locked: { reason: 'answered_before_coding', link: null, message: 'Unavailable: answered before coding started' },
    });
    mockFetch(routes(data));
    open();
    await screen.findByRole('textbox', { name: 'Link name' });
    expect(checkbox(2)).toBeDisabled();
    expect(within(checkbox(2).closest('li')!).getByText('Unavailable: answered before coding started')).toBeInTheDocument();
  });

  // @scenario client-links :: Team answer hint
  it('says under question 8 that the client sees the team answer preselected and may confirm it or choose another', async () => {
    mockFetch(routes());
    open();
    await screen.findByRole('textbox', { name: 'Link name' });
    const row = checkbox(8).closest('li')!;
    expect(row).toHaveTextContent(
      'The team already answered — the client will see it preselected with the mark “Suggested by the team” and can confirm it or choose another.',
    );
  });

  it('shows the form in Russian', async () => {
    mockFetch(routes());
    open(['ru']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Новая ссылка для клиента' })).toBeInTheDocument();
    expect(screen.getAllByText('Недоступен: уже в открытой ссылке «Invoice export: details»')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Создать ссылку' })).toBeInTheDocument();
  });
});
