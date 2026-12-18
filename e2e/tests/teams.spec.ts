import { expect, test } from '@playwright/test';
import { createProject, createTeam, createUser, setProjectTeams, signIn, uid } from '../helpers/hub';

// @scenario teams :: Developer sees the union of team projects
test('Anna in Billing (Lumen CRM, Romashka site) and Mobile (Mobile Bank Lite, Lumen CRM) sees exactly those three projects', async ({
  page,
}) => {
  const admin = await createUser('Oleg Admin', 'admin');
  const anna = await createUser('Anna Petrova');
  const id = uid();
  const lumen = await createProject(admin, `Lumen CRM ${id}`);
  const romashka = await createProject(admin, `Romashka site ${id}`);
  const mobileBank = await createProject(admin, `Mobile Bank Lite ${id}`);
  const sklad = await createProject(admin, `Sklad Pro ${id}`);
  const billing = await createTeam(admin, `Billing ${id}`, [anna]);
  const mobile = await createTeam(admin, `Mobile ${id}`, [anna]);
  const other = await createTeam(admin, `Warehouse ${id}`);
  await setProjectTeams(admin, lumen, [billing, mobile]);
  await setProjectTeams(admin, romashka, [billing]);
  await setProjectTeams(admin, mobileBank, [mobile]);
  await setProjectTeams(admin, sklad, [other]);
  await signIn(page.context(), anna);

  await page.goto('/projects');

  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  const names = page.locator('tbody .table__name');
  await expect(names).toHaveCount(3);
  expect((await names.allTextContents()).map((n) => n.trim()).sort()).toEqual(
    [lumen.name, mobileBank.name, romashka.name].sort(),
  );
});
