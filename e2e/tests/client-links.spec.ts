import { expect, test } from '@playwright/test';
import { addProjectMember, baseURL, createLink, createProject, createUser, signIn, uid, uploadChange, type KitQuestion } from '../helpers/hub';
import { changePagePath, dayMonthShort, devLinkCard, INVOICE_CHANGE, INVOICE_LINK, lumenWithInvoiceChange } from '../helpers/data';

const DAY = 24 * 60 * 60 * 1000;

function elevenQuestions(): KitQuestion[] {
  return Array.from({ length: 11 }, (_, i) => ({
    number: i + 1,
    text: i + 1 === 9 ? 'Which logo goes on the export?' : i + 1 === 10 ? 'Which page size does the export use?' : `Question ${i + 1} about the export?`,
    options: [
      { letter: 'A', text: 'Yes' },
      { letter: 'B', text: 'No' },
    ],
  }));
}

// @scenario client-links :: Link created
test('Anna creates "Logo and export size" with questions 9, 10 and 11: the change page lists it open for 7 days with "Sent 0 of 3"', async ({ page }) => {
  const anna = await createUser('Anna Petrova');
  const project = await createProject(anna, `Lumen CRM ${uid()}`);
  await uploadChange(project, 'add-export-layout', elevenQuestions());
  await signIn(page.context(), anna);

  await page.goto(changePagePath(project, 'add-export-layout'));
  await page.getByRole('link', { name: 'Create link for client' }).click();
  await page.getByLabel('Link name').fill('Logo and export size');
  for (const number of [9, 10, 11]) await page.getByRole('checkbox', { name: new RegExp(`^Q${number} `) }).check();
  await page.getByRole('button', { name: 'Create link' }).click();

  await expect(page).toHaveURL(new RegExp(`${changePagePath(project, 'add-export-layout')}$`));
  const card = devLinkCard(page, 'Logo and export size');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Open');
  await expect(card).toContainText('Sent 0 of 3');
  await expect(card).toContainText(`until ${dayMonthShort(new Date(Date.now() + 7 * DAY))}`);
  await expect(card.locator('.link-card__url')).toHaveText(new RegExp(`^${baseURL}/l/[^/]+$`));
});

// @scenario client-links :: Colleague closes a link
test('Igor, who sees Lumen CRM, closes Anna\'s link: it shows "Closed" and its client sees "Answers closed"', async ({ page, browser }) => {
  const { anna, project } = await lumenWithInvoiceChange();
  const igor = await createUser('Igor Volkov');
  await addProjectMember(anna, project, igor);
  const link = await createLink(anna, project, INVOICE_CHANGE, INVOICE_LINK, [1, 2, 3]);
  await signIn(page.context(), igor);

  await page.goto(changePagePath(project, INVOICE_CHANGE));
  const card = devLinkCard(page, INVOICE_LINK);
  await card.getByRole('button', { name: 'Close link…' }).click();
  const dialog = page.getByRole('dialog', { name: `Close link «${INVOICE_LINK}»?` });
  await dialog.getByRole('button', { name: 'Close link' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(card.locator('.status-badge')).toHaveText('Closed');

  const client = await browser.newContext({ baseURL, locale: 'en-GB' });
  const clientPage = await client.newPage();
  await clientPage.goto(link.path);
  await expect(clientPage.getByRole('heading', { name: 'Answers closed' })).toBeVisible();
  await client.close();
});
