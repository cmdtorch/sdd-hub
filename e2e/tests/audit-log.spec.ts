import { expect, test } from '@playwright/test';
import { baseURL, clientSaves, createTeam, createUser, setProjectTeams, signIn, uid } from '../helpers/hub';
import { FIVE_ANSWERS, INVOICE_LINK, lumenWithInvoiceLink } from '../helpers/data';

// @scenario audit-log :: Client send recorded
test('the client sends 5 of 7 answers on "Invoice export: details": the Audit page lists it by "Client by link" with the teams of Lumen CRM', async ({
  page,
  browser,
}) => {
  const admin = await createUser('Oleg Admin', 'admin');
  const { project, link } = await lumenWithInvoiceLink();
  const id = uid();
  const billing = await createTeam(admin, `Billing ${id}`);
  const mobile = await createTeam(admin, `Mobile ${id}`);
  await setProjectTeams(admin, project, [billing, mobile]);
  await clientSaves(link, FIVE_ANSWERS);

  // The client sends on the review page.
  await page.goto(`${link.path}/review`);
  await page.getByRole('button', { name: 'Send answers (5 of 7)' }).click();
  await expect(page.getByRole('heading', { name: 'Sent 5 of 7' })).toBeVisible();

  const adminContext = await browser.newContext({ baseURL, locale: 'en-GB' });
  await signIn(adminContext, admin);
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/admin/audit');
  const row = adminPage
    .getByRole('table', { name: 'Audit' })
    .getByRole('row')
    .filter({ hasText: `Sent answers in «${INVOICE_LINK}» — 5 of 7` })
    .filter({ hasText: billing.name });
  await expect(row).toHaveCount(1);
  await expect(row.locator('.audit-actor')).toHaveText('Client by link');
  await expect(row).toContainText(billing.name);
  await expect(row).toContainText(mobile.name);
  await adminContext.close();
});
