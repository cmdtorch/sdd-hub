import { expect, test } from '@playwright/test';
import { createTeam, createUser, signIn, uid } from '../helpers/hub';
import { baseURL } from '../helpers/hub';

async function createThroughForm(page: import('@playwright/test').Page, name: string) {
  await page.goto('/projects');
  await page.getByRole('link', { name: /^(New project|Create project)$/ }).first().click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Project “${name}” created` })).toBeVisible();
}

// @scenario projects :: Project created by a developer
test('Anna creates Shop App: she is its owner, no team sees it, Igor from Billing does not see it', async ({ page, browser }) => {
  const admin = await createUser('Oleg Admin', 'admin');
  const anna = await createUser('Anna Petrova');
  const igor = await createUser('Igor Volkov');
  await createTeam(admin, `Billing ${uid()}`, [anna, igor]);
  await createTeam(admin, `Mobile ${uid()}`, [anna]);
  const name = `Shop App ${uid()}`;
  await signIn(page.context(), anna);

  await createThroughForm(page, name);
  await page.getByRole('link', { name: 'Go to project' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();

  const members = page.locator('.members__owner');
  await expect(members).toContainText('Owner');
  await expect(members).toContainText('Anna Petrova');
  await page.goto('/projects');
  await expect(page.getByRole('link', { name, exact: true })).toBeVisible();

  const adminContext = await browser.newContext({ baseURL, locale: 'en-GB' });
  await signIn(adminContext, admin);
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/admin/projects');
  await adminPage.getByRole('link', { name, exact: true }).click();
  await expect(adminPage.getByText('Not open to any team: only administrators see the project.')).toBeVisible();
  await expect(adminPage.getByText(/· Anna Petrova$/)).toBeVisible();
  await adminContext.close();

  const igorContext = await browser.newContext({ baseURL, locale: 'en-GB' });
  await signIn(igorContext, igor);
  const igorPage = await igorContext.newPage();
  await igorPage.goto('/projects');
  await expect(igorPage.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  await expect(igorPage.getByText('No projects yet')).toBeVisible();
  await expect(igorPage.getByText(name)).toHaveCount(0);
  await igorContext.close();
});

// @scenario projects :: Token revealed after creation
test('after creating Shop App the page shows the full token, "Copy" and the two export lines', async ({ page, request }) => {
  const anna = await createUser('Anna Petrova');
  await signIn(page.context(), anna);

  await createThroughForm(page, `Shop App ${uid()}`);

  const token = (await page.getByTestId('full-token').textContent())!.trim();
  expect(token.length).toBeGreaterThanOrEqual(20);
  expect(token).not.toContain('•');
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
  const lines = page.getByTestId('kit-connect');
  await expect(lines).toContainText(`export SDD_HUB_URL=${baseURL}`);
  await expect(lines).toContainText(`export SDD_HUB_TOKEN=${token}`);
  // The revealed token is the project's working kit token.
  const kit = await request.get('/api/v1/answers/pending', {
    headers: { Authorization: `Bearer ${token}`, 'X-SDD-Hub-API': '1' },
  });
  expect(kit.status()).toBe(200);
});
