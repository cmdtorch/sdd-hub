import { expect, test } from '@playwright/test';
import { baseURL, clientSends, kitPendingAnswers, signIn } from '../helpers/hub';
import {
  changePagePath,
  dayMonthLong,
  devLinkCard,
  devQuestionCard,
  FIVE_ANSWERS,
  INVOICE_CHANGE,
  INVOICE_LINK,
  INVOICE_QUESTIONS,
  lumenWithInvoiceLink,
} from '../helpers/data';

// @scenario client-answering :: Partial send
test('the client answers 5 of 7 and presses "Send answers (5 of 7)": the change page and the kit get the 5 answers, the link page shows "Sent 5 of 7"', async ({
  page,
  browser,
}) => {
  const { anna, project, link } = await lumenWithInvoiceLink();

  await page.goto(link.path);
  await page.getByRole('link', { name: /^Continue from question 1/ }).click();
  for (const question of INVOICE_QUESTIONS) {
    await expect(page.getByRole('heading', { level: 1, name: question.text.replace(' (select all that apply)', '') })).toBeVisible();
    const letters = FIVE_ANSWERS[question.number];
    if (!letters) {
      await page.getByRole('button', { name: 'Skip' }).click();
      continue;
    }
    for (const letter of letters) {
      await page.getByRole(question.multiple ? 'checkbox' : 'radio', { name: new RegExp(`^${letter}\\. `) }).check();
    }
    await expect(page.locator('.client-card-top__counter')).toHaveText(`Answered ${question.number} of 7`);
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Check your answers' })).toBeVisible();
  await page.getByRole('button', { name: 'Send answers (5 of 7)' }).click();

  await expect(page.getByRole('heading', { name: 'Sent 5 of 7' })).toBeVisible();

  const pending = await kitPendingAnswers(project);
  expect(pending.changes.map((c) => c.change)).toEqual([INVOICE_CHANGE]);
  expect(pending.changes[0].questions.map((q) => q.number).sort()).toEqual([1, 2, 3, 4, 5]);

  const team = await browser.newContext({ baseURL, locale: 'en-GB' });
  await signIn(team, anna);
  const teamPage = await team.newPage();
  await teamPage.goto(changePagePath(project, INVOICE_CHANGE));
  for (const number of [1, 2, 3, 4, 5]) {
    await expect(devQuestionCard(teamPage, number).locator('.question-card__status')).toHaveText('Answered by client');
  }
  await expect(devQuestionCard(teamPage, 1)).toContainText('C — CSV for 1C');
  await expect(devQuestionCard(teamPage, 2)).toContainText('Client answerA, B · sent');
  for (const number of [6, 7]) {
    await expect(devQuestionCard(teamPage, number).locator('.question-card__status')).not.toHaveText('Answered by client');
  }
  await expect(devLinkCard(teamPage, INVOICE_LINK)).toContainText('Sent 5 of 7');
  await team.close();
});

// @scenario client-answering :: Closed by a developer
test('after Anna closes the link with 5 of 7 sent, the client page shows "Answers closed", who closed it and when, and "Answers sent: 5 of 7"', async ({
  page,
  browser,
}) => {
  const { anna, project, link } = await lumenWithInvoiceLink();
  await clientSends(link, FIVE_ANSWERS);

  const team = await browser.newContext({ baseURL, locale: 'en-GB' });
  await signIn(team, anna);
  const teamPage = await team.newPage();
  await teamPage.goto(changePagePath(project, INVOICE_CHANGE));
  await devLinkCard(teamPage, INVOICE_LINK).getByRole('button', { name: 'Close link…' }).click();
  await teamPage.getByRole('dialog').getByRole('button', { name: 'Close link' }).click();
  await expect(devLinkCard(teamPage, INVOICE_LINK).locator('.status-badge')).toHaveText('Closed');
  await team.close();

  await page.goto(link.path);

  await expect(page.getByRole('heading', { name: 'Answers closed' })).toBeVisible();
  await expect(page.getByText(`Anna Petrova closed the link «${INVOICE_LINK}» on ${dayMonthLong(new Date())}`)).toBeVisible();
  await expect(page.getByText('Answers sent: 5 of 7')).toBeVisible();
});
