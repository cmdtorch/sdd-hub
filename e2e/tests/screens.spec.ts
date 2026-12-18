// Visual check (openspec/protocols/e2e.md §9): snapshot steps that open every screen of
// openspec/changes/hub-mvp/sources/ui/ at the screenshot's window size (half its pixels, at device
// scale 2) and in its state, in Russian like the mockups, and save a snapshot under
// <os.tmpdir()>/hub-mvp-screens/<the screenshot's file name>. The composite screenshots 08 and 16 get
// one snapshot per state (`08-client-states--<state>.png`). No assertions on looks: the snapshots
// are compared by eye.
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import {
  addProjectMember,
  clientSaves,
  clientSends,
  closeLink,
  configuredAdminEmail,
  createLink,
  createProject,
  createTeam,
  createUser,
  setProjectTeams,
  signIn,
  uid,
  uploadChange,
  type HubLink,
  type HubProject,
  type HubTeam,
  type HubUser,
  type KitFile,
  type KitQuestion,
} from '../helpers/hub';

const OUT = join(tmpdir(), 'hub-mvp-screens');
const SOURCES = join(__dirname, '..', '..', 'openspec', 'changes', 'hub-mvp', 'sources', 'ui');

test.use({ locale: 'ru-RU', deviceScaleFactor: 2 });

/** The window size of a screenshot: its pixels at device scale 2. */
function sizeOf(file: string): { width: number; height: number } {
  const header = readFileSync(join(SOURCES, file)).subarray(16, 24);
  return { width: header.readUInt32BE(0) / 2, height: header.readUInt32BE(4) / 2 };
}

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

async function snap(page: Page, file: string) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: join(OUT, file) });
}

// --- test files ------------------------------------------------------------------------------

function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([length, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0xd8)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function pdf(): Buffer {
  const text = 'BT /F1 16 Tf 30 230 Td (Invoice export - layout) Tj 0 -30 Td /F1 11 Tf (Date  Number  Amount  Currency) Tj ET';
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 280]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>\nstream\n${text}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const FILES: KitFile[] = [
  { path: 'clarifications.md', content: Buffer.from('# Clarifications\n') },
  { path: 'sources/export-layout.pdf', content: pdf() },
  { path: 'sources/roles.md', content: Buffer.from('# Роли и доступы\n\n- Владелец\n- Бухгалтер\n') },
  { path: 'sources/ui/export.png', content: png(320, 200) },
];

const QUESTIONS: KitQuestion[] = [
  {
    number: 1,
    text: 'В каком формате бухгалтерии удобнее получать выгрузку счетов?',
    why: 'От формата зависит, как бухгалтер загрузит счета в 1С.',
    options: [
      { letter: 'A', text: 'PDF — для печати' },
      { letter: 'B', text: 'XLSX — таблица Excel' },
      { letter: 'C', text: 'CSV — файл для загрузки в 1С' },
    ],
    recommended: 'C',
  },
  {
    number: 2,
    text: 'Кто будет делать выгрузку? (select all that apply)',
    multiple: true,
    options: [
      { letter: 'A', text: 'Владелец' },
      { letter: 'B', text: 'Бухгалтер' },
      { letter: 'C', text: 'Финансовый директор' },
    ],
  },
  {
    number: 3,
    text: 'Как часто вам нужна выгрузка?',
    options: [
      { letter: 'A', text: 'Только вручную, по кнопке' },
      { letter: 'B', text: 'Автоматически раз в месяц — письмом на почту' },
      { letter: 'C', text: 'И вручную, и автоматически раз в месяц' },
    ],
    answer: 'C',
  },
  {
    number: 4,
    text: 'Какие счета попадают в выгрузку?',
    options: [
      { letter: 'A', text: 'Только оплаченные' },
      { letter: 'B', text: 'Все' },
    ],
  },
  {
    number: 5,
    text: 'Как показывать суммы в другой валюте?',
    why: 'В макете выгрузки есть строки в USD и EUR.',
    options: [
      { letter: 'A', text: 'В валюте счёта' },
      { letter: 'B', text: 'Пересчитать в рубли' },
    ],
    followUpOf: [1],
  },
  {
    number: 6,
    text: 'Нужны ли отменённые счета?',
    options: [
      { letter: 'A', text: 'Да' },
      { letter: 'B', text: 'Нет' },
    ],
  },
  {
    number: 7,
    text: 'Куда сохранять файл выгрузки?',
    options: [
      { letter: 'A', text: 'Скачивать в браузере' },
      { letter: 'B', text: 'Отправлять на почту' },
      { letter: 'X', text: 'Другое' },
    ],
  },
];

const ALL = [1, 2, 3, 4, 5, 6, 7];
const LINK_FILES = ['sources/export-layout.pdf', 'sources/roles.md'];
const FIVE: Record<number, string[]> = { 1: ['C'], 2: ['A', 'B'], 4: ['A'], 5: ['B'], 6: ['B'] };
const LINK_NAME = 'Экспорт счетов: уточнения';

interface Data {
  admin: HubUser;
  anna: HubUser;
  billing: HubTeam;
  lumen: HubProject;
  emptyUser: HubUser;
  emptyProject: HubProject;
  draft: HubLink;
  review: HubLink;
  thanks: HubLink;
  sent: HubLink;
  done: HubLink;
  closed: HubLink;
}

let data: Data;

test.beforeAll(async () => {
  test.setTimeout(240_000);
  const id = uid();
  const admin = await createUser('Олег Смирнов', 'admin', configuredAdminEmail);
  const anna = await createUser('Анна Петрова');
  const igor = await createUser('Игорь Волков');
  const emptyUser = await createUser('Мария Новикова');
  const billing = await createTeam(admin, `Биллинг ${id}`, [anna, igor]);
  const mobile = await createTeam(admin, `Мобайл ${id}`, [anna]);
  const lumen = await createProject(anna, `Lumen CRM ${id}`);
  await setProjectTeams(admin, lumen, [billing, mobile]);
  await addProjectMember(anna, lumen, igor);
  const emptyProject = await createProject(anna, `Склад Pro ${id}`);
  const romashka = await createProject(admin, `Сайт Ромашка ${id}`);
  await setProjectTeams(admin, romashka, [billing]);

  for (const change of [
    'add-invoice-export',
    'invoice-export-draft',
    'invoice-export-review',
    'invoice-export-thanks',
    'invoice-export-done',
    'invoice-export-closed',
  ]) {
    await uploadChange(lumen, change, QUESTIONS, FILES);
  }
  const eleven: KitQuestion[] = Array.from({ length: 11 }, (_, i) => ({
    ...QUESTIONS[i % 7],
    number: i + 1,
    answer: '',
    followUpOf: [],
    text: `${QUESTIONS[i % 7].text.replace(' (select all that apply)', '')} (${i + 1})`,
    multiple: false,
  }));
  await uploadChange(lumen, 'add-export-layout', eleven, FILES);
  await uploadChange(lumen, 'add-reminders', [], [FILES[0]]);

  const first = await createLink(anna, lumen, 'add-invoice-export', 'Первая версия вопросов', [6, 7]);
  await closeLink(anna, first);
  const sent = await createLink(anna, lumen, 'add-invoice-export', LINK_NAME, ALL, LINK_FILES);
  await clientSends(sent, FIVE);

  const draft = await createLink(anna, lumen, 'invoice-export-draft', LINK_NAME, ALL, LINK_FILES);
  await clientSaves(draft, { 1: ['C'] });
  const review = await createLink(anna, lumen, 'invoice-export-review', LINK_NAME, ALL, LINK_FILES);
  await clientSaves(review, FIVE);
  const thanks = await createLink(anna, lumen, 'invoice-export-thanks', LINK_NAME, ALL, LINK_FILES);
  await clientSaves(thanks, FIVE);
  const done = await createLink(anna, lumen, 'invoice-export-done', LINK_NAME, ALL, LINK_FILES);
  await clientSends(done, { ...FIVE, 3: ['C'], 7: ['A'] });
  const closed = await createLink(anna, lumen, 'invoice-export-closed', LINK_NAME, ALL, LINK_FILES);
  await clientSends(closed, FIVE);
  await closeLink(anna, closed);
  await createLink(anna, lumen, 'add-export-layout', 'Логотип и размер выгрузки', [9, 10, 11]);

  data = { admin, anna, billing, lumen, emptyUser, emptyProject, draft, review, thanks, sent, done, closed };
});

function changeUrl(change: string, project = data.lumen) {
  return `/p/${encodeURIComponent(project.slug)}/changes/${encodeURIComponent(change)}`;
}

// --- client --------------------------------------------------------------------------------------

test('01-client-link: link page with a draft (1 of 7 answered)', async ({ page }) => {
  await page.setViewportSize(sizeOf('01-client-link.png'));
  await page.goto(data.draft.path);
  await expect(page.getByRole('heading', { level: 1, name: LINK_NAME })).toBeVisible();
  await snap(page, '01-client-link.png');
});

test('02-client-link-sent: link page after sending 5 of 7', async ({ page }) => {
  await page.setViewportSize(sizeOf('02-client-link-sent.png'));
  await page.goto(data.sent.path);
  await expect(page.getByRole('heading', { level: 1, name: LINK_NAME })).toBeVisible();
  await snap(page, '02-client-link-sent.png');
});

test('03-client-question: a question card of a draft', async ({ page }) => {
  await page.setViewportSize(sizeOf('03-client-question.png'));
  await page.goto(`${data.draft.path}/q/2`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '03-client-question.png');
});

test('04-client-question-sent: question 3 with the team answer after a send', async ({ page }) => {
  await page.setViewportSize(sizeOf('04-client-question-sent.png'));
  await page.goto(`${data.sent.path}/q/3`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '04-client-question-sent.png');
});

test('05-client-attachment: the PDF viewer', async ({ page }) => {
  await page.setViewportSize(sizeOf('05-client-attachment.png'));
  await page.goto(`${data.draft.path}/files/sources/export-layout.pdf`);
  await expect(page.getByText('export-layout.pdf').first()).toBeVisible();
  await page.waitForTimeout(1500);
  await snap(page, '05-client-attachment.png');
});

test('06-client-review: review with 5 of 7 answered', async ({ page }) => {
  await page.setViewportSize(sizeOf('06-client-review.png'));
  await page.goto(`${data.review.path}/review`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '06-client-review.png');
});

test('07-client-thanks: the page right after "Send answers"', async ({ page }) => {
  await page.setViewportSize(sizeOf('07-client-thanks.png'));
  await page.goto(`${data.thanks.path}/review`);
  await page.getByRole('button', { name: /\(5 из 7\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Отправлено 5 из 7' })).toBeVisible();
  await snap(page, '07-client-thanks.png');
});

test('08-client-states: loading, load error, link closed, all answered', async ({ page }) => {
  await page.setViewportSize(PHONE);

  await page.route('**/api/client/**', () => new Promise(() => {}));
  await page.goto(data.draft.path);
  await expect(page.getByRole('status')).toBeVisible();
  await page.screenshot({ path: join(OUT, '08-client-states--loading.png') });
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  await page.route('**/api/client/**', (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto(data.draft.path);
  await expect(page.getByRole('button', { name: 'Попробовать снова' })).toBeVisible();
  await snap(page, '08-client-states--load-error.png');
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  await page.goto(data.closed.path);
  await expect(page.getByRole('heading', { name: 'Приём ответов закрыт' })).toBeVisible();
  await snap(page, '08-client-states--closed.png');

  await page.goto(data.done.path);
  await expect(page.getByRole('heading', { level: 1, name: LINK_NAME })).toBeVisible();
  await snap(page, '08-client-states--all-answered.png');
});

// --- developer -----------------------------------------------------------------------------------

test('09-dev-login: sign-in page', async ({ page }) => {
  await page.setViewportSize(sizeOf('09-dev-login.png'));
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '09-dev-login.png');
});

test('10-dev-projects: Anna\'s projects', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('10-dev-projects.png'));
  await page.goto('/projects');
  await expect(page.getByRole('link', { name: data.lumen.name })).toBeVisible();
  await snap(page, '10-dev-projects.png');
});

test('11-dev-new-project: the new project form', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('11-dev-new-project.png'));
  await page.goto('/projects/new');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '11-dev-new-project.png');
});

test('12-dev-project: the changes of Lumen CRM', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('12-dev-project.png'));
  await page.goto(`/p/${data.lumen.slug}`);
  await expect(page.getByRole('link', { name: 'add-invoice-export' })).toBeVisible();
  await snap(page, '12-dev-project.png');
});

test('13-dev-change: the change page with a sent link and a closed link', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('13-dev-change.png'));
  await page.goto(changeUrl('add-invoice-export'));
  await expect(page.getByRole('article', { name: 'Q1', exact: true })).toBeVisible();
  await snap(page, '13-dev-change.png');
});

test('14-dev-new-link: the new link form with locked questions', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('14-dev-new-link.png'));
  await page.goto(`${changeUrl('add-export-layout')}/links/new`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('checkbox', { name: /^Q1 / }).check();
  await page.getByRole('checkbox', { name: /^Q2 / }).check();
  await snap(page, '14-dev-new-link.png');
});

test('15-dev-project-settings: token, members, archive', async ({ page }) => {
  await signIn(page.context(), data.anna);
  await page.setViewportSize(sizeOf('15-dev-project-settings.png'));
  await page.goto(`/p/${data.lumen.slug}/settings`);
  await expect(page.getByRole('heading', { name: 'Участники' })).toBeVisible();
  await snap(page, '15-dev-project-settings.png');
});

test('16-dev-states: empty projects, project loading, stale upload, no questions, all answered, no changes', async ({
  page,
  context,
}) => {
  await page.setViewportSize(DESKTOP);

  await signIn(context, data.emptyUser);
  await page.goto('/projects');
  await expect(page.getByText('Пока нет проектов')).toBeVisible();
  await snap(page, '16-dev-states--projects-empty.png');

  await context.clearCookies();
  await signIn(context, data.anna);
  await page.route('**/api/web/projects/**', () => new Promise(() => {}));
  await page.goto(`/p/${data.lumen.slug}`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, '16-dev-states--project-loading.png') });
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  // A stale upload needs an upload 3 days ago: the real answer with `staleUploadDays` set to 3.
  await page.route(/\/api\/web\/projects\/[^/]+\/changes\/add-invoice-export(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.states.staleUploadDays = 3;
    await route.fulfill({ response, json: body });
  });
  await page.goto(changeUrl('add-invoice-export'));
  await expect(page.getByRole('article', { name: 'Q1', exact: true })).toBeVisible();
  await snap(page, '16-dev-states--change-stale.png');
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  await page.goto(changeUrl('add-reminders'));
  await expect(page.getByRole('heading', { name: 'Вопросов пока нет' })).toBeVisible();
  await snap(page, '16-dev-states--change-no-questions.png');

  await page.goto(changeUrl('invoice-export-done'));
  await expect(page.getByRole('heading', { name: /Все 7 вопрос/ })).toBeVisible();
  await snap(page, '16-dev-states--change-all-answered.png');

  await page.goto(`/p/${data.emptyProject.slug}`);
  // The "no changes yet / connect the kit" state is out of scope (ui-inventory): the empty Changes tab is shown.
  await expect(page.getByText('В этой вкладке изменений нет.')).toBeVisible();
  await snap(page, '16-dev-states--project-no-changes.png');
});

// --- administration ------------------------------------------------------------------------------

test('17-admin-users: the users list', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('17-admin-users.png'));
  await page.goto('/admin/users');
  await expect(page.getByRole('table')).toBeVisible();
  await snap(page, '17-admin-users.png');
});

test('18-admin-user: Anna\'s user page', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('18-admin-user.png'));
  await page.goto(`/admin/users/${data.anna.id}`);
  await expect(page.getByRole('heading', { level: 1, name: data.anna.name })).toBeVisible();
  await snap(page, '18-admin-user.png');
});

test('19-admin-add-user: the invitation form', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('19-admin-add-user.png'));
  await page.goto('/admin/users/new');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await snap(page, '19-admin-add-user.png');
});

test('20-admin-teams: the teams list', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('20-admin-teams.png'));
  await page.goto('/admin/teams');
  await expect(page.getByRole('link', { name: data.billing.name })).toBeVisible();
  await snap(page, '20-admin-teams.png');
});

test('21-admin-team: the Billing team', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('21-admin-team.png'));
  await page.goto(`/admin/teams/${data.billing.id}`);
  await expect(page.getByRole('heading', { level: 1, name: data.billing.name })).toBeVisible();
  await snap(page, '21-admin-team.png');
});

test('22-admin-projects: every project', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('22-admin-projects.png'));
  await page.goto('/admin/projects');
  await expect(page.getByRole('table')).toBeVisible();
  await snap(page, '22-admin-projects.png');
});

test('23-admin-project: Lumen CRM for the administrator', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('23-admin-project.png'));
  await page.goto(`/admin/projects/${data.lumen.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: data.lumen.name })).toBeVisible();
  await snap(page, '23-admin-project.png');
});

test('24-admin-links: every client link', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('24-admin-links.png'));
  await page.goto('/admin/links');
  await expect(page.getByRole('table')).toBeVisible();
  await snap(page, '24-admin-links.png');
});

test('25-admin-audit: the audit log', async ({ page }) => {
  await signIn(page.context(), data.admin);
  await page.setViewportSize(sizeOf('25-admin-audit.png'));
  await page.goto('/admin/audit');
  await expect(page.getByRole('table')).toBeVisible();
  await snap(page, '25-admin-audit.png');
});
