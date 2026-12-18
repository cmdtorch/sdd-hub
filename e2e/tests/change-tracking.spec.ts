import { expect, test } from '@playwright/test';
import { clientSends, signIn } from '../helpers/hub';
import { changePagePath, dayMonthShort, devQuestionCard, INVOICE_CHANGE, lumenWithInvoiceLink } from '../helpers/data';

// @scenario change-tracking :: Client answer shown
test('after the client sent C to question 1 its card shows C marked "client", the client answer with the send time and "Answered by client"', async ({
  page,
}) => {
  const { anna, project, link } = await lumenWithInvoiceLink();
  await clientSends(link, { 1: ['C'] });
  await signIn(page.context(), anna);

  await page.goto(changePagePath(project, INVOICE_CHANGE));

  const card = devQuestionCard(page, 1);
  await expect(card.getByRole('listitem').filter({ hasText: 'CSV for 1C' })).toContainText('✓ client');
  await expect(card.getByRole('listitem').filter({ hasText: 'PDF' })).not.toContainText('client');
  const answer = card.getByRole('region', { name: 'Client answer' });
  await expect(answer.getByRole('paragraph')).toHaveText(
    new RegExp(`^C — CSV for 1C · sent ${dayMonthShort(new Date())}, \\d{2}:\\d{2}$`),
  );
  await expect(card.locator('.question-card__status')).toHaveText('Answered by client');
});
