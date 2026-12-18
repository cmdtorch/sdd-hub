// The example data of the specs (Lumen CRM, "Invoice export: details", Anna Petrova, Igor), built
// fresh for each test with unique project, team and user names.
import { expect, type Page } from '@playwright/test';
import { createLink, createProject, createUser, uid, uploadChange, type HubLink, type HubProject, type HubUser, type KitFile, type KitQuestion } from './hub';

export const INVOICE_CHANGE = 'add-invoice-export';
export const INVOICE_LINK = 'Invoice export: details';

/** The seven questions of the invoice export change; question 1 offers C "CSV for 1C". */
export const INVOICE_QUESTIONS: KitQuestion[] = [
  {
    number: 1,
    text: 'In which format should the accountant get the invoice export?',
    why: 'The export screen offers one format.',
    options: [
      { letter: 'A', text: 'PDF' },
      { letter: 'B', text: 'XLSX' },
      { letter: 'C', text: 'CSV for 1C' },
    ],
    recommended: 'C',
  },
  {
    number: 2,
    text: 'Who exports the invoices? (select all that apply)',
    multiple: true,
    options: [
      { letter: 'A', text: 'Owner' },
      { letter: 'B', text: 'Accountant' },
      { letter: 'C', text: 'Finance director' },
    ],
  },
  {
    number: 3,
    text: 'How often are invoices exported?',
    options: [
      { letter: 'A', text: 'By hand' },
      { letter: 'B', text: 'Once a month' },
    ],
  },
  {
    number: 4,
    text: 'Which invoices go into the export?',
    options: [
      { letter: 'A', text: 'Paid only' },
      { letter: 'B', text: 'All' },
    ],
  },
  {
    number: 5,
    text: 'Should the export include cancelled invoices?',
    options: [
      { letter: 'A', text: 'Yes' },
      { letter: 'B', text: 'No' },
    ],
  },
  {
    number: 6,
    text: 'Which currency do the amounts use?',
    options: [
      { letter: 'A', text: 'The invoice currency' },
      { letter: 'B', text: 'Always AZN' },
    ],
  },
  {
    number: 7,
    text: 'Where is the export file saved?',
    options: [
      { letter: 'A', text: 'Downloaded by the browser' },
      { letter: 'B', text: 'Sent by email' },
    ],
  },
];

/** Answers of the client to questions 1–5 (6 and 7 stay unanswered). */
export const FIVE_ANSWERS: Record<number, string[]> = { 1: ['C'], 2: ['A', 'B'], 3: ['B'], 4: ['A'], 5: ['B'] };

export interface LumenSetup {
  anna: HubUser;
  project: HubProject;
}

/** Anna Petrova with her project "Lumen CRM <uid>" and its uploaded invoice export change. */
export async function lumenWithInvoiceChange(files: KitFile[] = []): Promise<LumenSetup> {
  const anna = await createUser('Anna Petrova');
  const project = await createProject(anna, `Lumen CRM ${uid()}`);
  await uploadChange(project, INVOICE_CHANGE, INVOICE_QUESTIONS, files);
  return { anna, project };
}

/** …and Anna's link "Invoice export: details" with the seven questions. */
export async function lumenWithInvoiceLink(files: string[] = [], kitFiles: KitFile[] = []): Promise<LumenSetup & { link: HubLink }> {
  const setup = await lumenWithInvoiceChange(kitFiles);
  const link = await createLink(setup.anna, setup.project, INVOICE_CHANGE, INVOICE_LINK, [1, 2, 3, 4, 5, 6, 7], files);
  return { ...setup, link };
}

/** The developer change page path. */
export function changePagePath(project: HubProject, change: string): string {
  return `/p/${encodeURIComponent(project.slug)}/changes/${encodeURIComponent(change)}`;
}

/** "17 December" (the interface's English day and month, as the client pages write dates). */
export function dayMonthLong(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(date);
}

/** "24 Dec" (the change page's short date). */
export function dayMonthShort(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date).replace(/\.$/, '');
}

/** The question card of the developer change page. */
export function devQuestionCard(page: Page, number: number) {
  return page.getByRole('article', { name: `Q${number}`, exact: true });
}

/** The link card of the developer change page. */
export function devLinkCard(page: Page, name: string) {
  return page.getByRole('article', { name, exact: true });
}

export async function expectOnSignIn(page: Page) {
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Hub' })).toBeVisible();
}
