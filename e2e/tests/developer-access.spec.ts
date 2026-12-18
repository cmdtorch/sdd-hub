import { expect, test } from '@playwright/test';
import { createProject, createUser, signIn, uid } from '../helpers/hub';
import { expectOnSignIn } from '../helpers/data';

// @scenario developer-access :: Not signed in
test('a project page address without a session opens the sign-in page and sends no project data', async ({ page }) => {
  const anna = await createUser('Anna Petrova');
  const project = await createProject(anna, `Lumen CRM ${uid()}`);
  const projectAnswers: number[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/web/projects')) projectAnswers.push(response.status());
  });

  await page.goto(`/p/${project.slug}`);

  await expectOnSignIn(page);
  await expect(page.getByText(project.name)).toHaveCount(0);
  expect(projectAnswers.filter((status) => status < 400)).toEqual([]);
});

// @scenario developer-access :: Developer cannot open administration
test('a developer opening an administration address gets "Page not found" and no admin data', async ({ page, context }) => {
  const igor = await createUser('Igor Developer');
  await signIn(context, igor);
  await page.goto('/admin/users');

  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Administration' })).toHaveCount(0);
  await expect(page.getByRole('table')).toHaveCount(0);
  const adminData = await page.request.get('/api/web/admin/users');
  expect(adminData.status()).toBe(404);
});
