import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { renderWithProviders } from '../test/renderApp';
import { TOKEN, makeLink, question, sendAnswers, serveLink } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function openCard(number: number, languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path: `/l/${TOKEN}/q/${number}`, languages },
  );
}

const option = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
const radio = (name: RegExp) => screen.getByRole('radio', { name }) as HTMLInputElement;

function allOptions(): HTMLInputElement[] {
  const group = screen.getByRole('group', { name: /^Choose/ });
  return [...within(group).queryAllByRole('checkbox'), ...within(group).queryAllByRole('radio')] as HTMLInputElement[];
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('question card', () => {
  // @scenario client-answering :: Multiple choice card
  it('shows a multiple-choice Main question with its why text and check boxes', async () => {
    serveLink(makeLink());

    openCard(2);

    expect(await screen.findByText('Question 2 of 7')).toBeInTheDocument();
    expect(screen.getByText('General question')).toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Who in your company should be able to export invoices?');
    expect(heading.textContent).not.toMatch(/select all that apply/i);
    expect(screen.getByText(/^Why we ask/)).toBeInTheDocument();
    expect(screen.getByText('The export holds amounts and client details, so access is better limited.')).toBeInTheDocument();
    expect(screen.getByText('Choose all that apply')).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-label') ?? box.closest('label')?.textContent)).toEqual([
      'A. Account owner',
      'B. Accountant',
      'C. Sales managers',
      'D. External auditor',
      'X. Other',
    ]);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('labels Technical and Apply rounds', async () => {
    serveLink(makeLink());
    const first = openCard(4);
    expect(await screen.findByText('Technical question')).toBeInTheDocument();
    first.unmount();
    openCard(5);
    expect(await screen.findByText('Clarification')).toBeInTheDocument();
  });

  // @scenario client-answering :: Single choice card
  it('shows "Choose one option" and choosing B unselects A', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    openCard(7);

    expect(await screen.findByText('Choose one option')).toBeInTheDocument();
    await user.click(radio(/^A\. Yes/));
    expect(radio(/^A\. Yes/)).toBeChecked();
    await user.click(radio(/^B\. No/));

    expect(radio(/^B\. No/)).toBeChecked();
    expect(radio(/^A\. Yes/)).not.toBeChecked();
    expect(puts.at(-1)).toEqual({ number: 7, body: { letters: ['B'], other: null, note: null } });
  });

  // @scenario client-answering :: Skip an unanswered question
  it('opens question 3 on "Skip" and leaves question 2 unanswered', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    openCard(2);

    await user.click(await screen.findByRole('button', { name: 'Skip' }));

    expect(await screen.findByText('Question 3 of 7')).toBeInTheDocument();
    expect(puts).toEqual([]);
    await user.click(screen.getByRole('link', { name: 'All questions' }));
    const items = within(await screen.findByRole('list', { name: 'All questions' })).getAllByRole('listitem');
    expect(items[1].querySelector('.client-question-item__state')).toHaveTextContent('No answer');
    expect(screen.getByText('Answered 0 of 7')).toBeInTheDocument();
  });

  // @scenario client-answering :: Back and all questions
  it('opens question 2 on "Back" and the link page on "All questions"', async () => {
    const user = userEvent.setup();
    serveLink(makeLink());

    openCard(3);

    await user.click(await screen.findByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Question 2 of 7')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/q/2`);

    await user.click(screen.getByRole('link', { name: 'All questions' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/l/${TOKEN}$`));
  });

  // @scenario client-answering :: Last question leads to review
  it('opens the review page on "Next" on the last question', async () => {
    const user = userEvent.setup();
    serveLink(makeLink());

    openCard(7);

    await user.click(await screen.findByRole('radio', { name: /^A\. Yes/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/review`);
  });
});

describe('kinds of answers', () => {
  // @scenario client-answering :: Other with text
  it('holds X with the text "Finance director"', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    openCard(2);

    await user.click(await screen.findByRole('checkbox', { name: /^X\. Other/ }));
    await user.type(screen.getByRole('textbox', { name: 'Your answer for “Other”' }), 'Finance director');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Question 3 of 7')).toBeInTheDocument();
    expect(await screen.findByText('Answered 1 of 7')).toBeInTheDocument();
    expect(puts.at(-1)).toEqual({ number: 2, body: { letters: ['X'], other: 'Finance director', note: null } });
  });

  // @scenario client-answering :: Other without text
  it('counts only "Other" with an empty text as unanswered and asks for the text', async () => {
    const user = userEvent.setup();
    serveLink(makeLink());

    openCard(2);

    await user.click(await screen.findByRole('checkbox', { name: /^X\. Other/ }));

    const field = screen.getByRole('textbox', { name: 'Your answer for “Other”' });
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Write your answer, or the question stays unanswered.')).toBeInTheDocument();
    expect(await screen.findByText('Answered 0 of 7')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'All questions' }));
    const items = within(await screen.findByRole('list', { name: 'All questions' })).getAllByRole('listitem');
    expect(items[1].querySelector('.client-question-item__state')).toHaveTextContent('No answer');
  });

  // @scenario client-answering :: Note added
  it('keeps the note "Only for paid invoices" with the answer', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    const first = openCard(7);

    await user.click(await screen.findByRole('radio', { name: /^A\. Yes/ }));
    await user.click(screen.getByRole('button', { name: 'Add a note to the answer' }));
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Only for paid invoices');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByTestId('location')).toHaveTextContent(`/l/${TOKEN}/review`);
    await vi.waitFor(() =>
      expect(puts.at(-1)).toEqual({ number: 7, body: { letters: ['A'], other: null, note: 'Only for paid invoices' } }),
    );

    first.unmount();
    openCard(7);
    expect(await screen.findByRole('textbox', { name: 'Note' })).toHaveValue('Only for paid invoices');
    expect(radio(/^A\. Yes/)).toBeChecked();
  });
});

describe('team answer to confirm', () => {
  // @scenario client-answering :: Team answer preselected
  it('preselects C marked "Suggested by the team" and offers "Confirm answer C"', async () => {
    serveLink(makeLink());

    openCard(3);

    expect(await screen.findByText('The team already suggested answer C.')).toBeInTheDocument();
    expect(radio(/^C\. By hand and monthly/)).toBeChecked();
    expect(radio(/^C\. By hand and monthly/).closest('label')).toHaveTextContent('Suggested by the team');
    expect(radio(/^A\./)).not.toBeChecked();
    expect(screen.getAllByText('Suggested by the team')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Confirm answer C' })).toBeInTheDocument();
  });

  // @scenario client-answering :: Confirming the team answer
  it('answers C on "Confirm answer C" and counts question 3 as answered', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    openCard(3);

    await user.click(await screen.findByRole('button', { name: 'Confirm answer C' }));

    expect(puts).toEqual([{ number: 3, body: { letters: ['C'], other: null, note: null } }]);
    expect(await screen.findByText('Answered 1 of 7')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm answer C' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'All questions' }));
    const items = within(await screen.findByRole('list', { name: 'All questions' })).getAllByRole('listitem');
    expect(items[2].querySelector('.client-question-item__state')).toHaveTextContent('Answered');
  });

  // @scenario client-answering :: Unconfirmed team answer does not count
  it('saves nothing when the client leaves question 3 unconfirmed, which stays unanswered', async () => {
    const user = userEvent.setup();
    const { puts } = serveLink(makeLink());

    openCard(3);

    await user.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Question 4 of 7')).toBeInTheDocument();
    expect(puts).toEqual([]);
    expect(screen.getByText('Answered 0 of 7')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'All questions' }));
    const items = within(await screen.findByRole('list', { name: 'All questions' })).getAllByRole('listitem');
    expect(items[2].querySelector('.client-question-item__state')).toHaveTextContent('Awaiting your confirmation');
  });

  // @scenario client-answering :: Team answer with Other text
  it('preselects A and X with "finance director" in the Other field', async () => {
    serveLink(makeLink());

    openCard(5);

    expect(await screen.findByText('The team already suggested answer A, X.')).toBeInTheDocument();
    expect(option(/^A\. Account owner/)).toBeChecked();
    expect(option(/^B\. Accountant/)).not.toBeChecked();
    expect(option(/^X\. Other/)).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Your answer for “Other”' })).toHaveValue('finance director');
    expect(screen.getByRole('button', { name: 'Confirm answer A, X' })).toBeInTheDocument();
  });

  // @scenario client-answering :: Team answer without letters
  it('shows the team text with nothing preselected and no confirm button', async () => {
    serveLink(makeLink());

    openCard(6);

    expect(await screen.findByText('The team already suggested: depends on the accountant')).toBeInTheDocument();
    expect(allOptions().filter((input) => input.checked)).toEqual([]);
    expect(screen.queryByRole('button', { name: /^Confirm answer/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Suggested by the team')).not.toBeInTheDocument();
  });

  // @scenario client-answering :: Recommendation hidden
  it('marks and selects no option of a question with only a recommendation', async () => {
    serveLink(makeLink());

    openCard(4);

    expect(await screen.findByText('Question 4 of 7')).toBeInTheDocument();
    expect(allOptions()).toHaveLength(3);
    expect(allOptions().filter((input) => input.checked)).toEqual([]);
    expect(screen.queryByText('Suggested by the team')).not.toBeInTheDocument();
    expect(screen.queryByText(/The team already suggested/)).not.toBeInTheDocument();
    expect(screen.queryByText(/recommend/i)).not.toBeInTheDocument();
  });
});

describe('draft and changes after sending', () => {
  // @scenario client-answering :: Draft on another device
  it('shows the draft kept on the Hub when the link is opened again', async () => {
    const link = makeLink();
    question(link, 1).draft = { letters: ['C'], other: null, note: null };
    serveLink(link);

    openCard(1);

    expect(await screen.findByRole('radio', { name: /^C\. CSV/ })).toBeChecked();
    expect(screen.getByText('Answered 1 of 7')).toBeInTheDocument();
  });

  // @scenario client-answering :: Edited answer reaches the team
  it('sends a changed answer at once after the first send', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    sendAnswers(link, { 1: ['C'], 2: ['A'], 3: ['C'], 4: ['B'], 5: ['A'] });
    const { puts } = serveLink(link);

    openCard(1);

    expect(await screen.findByRole('radio', { name: /^C\. CSV/ })).toBeChecked();
    await user.click(radio(/^A\. 1C/));

    expect(puts).toEqual([{ number: 1, body: { letters: ['A'], other: null, note: null } }]);
    expect(question(link, 1).sent?.letters).toEqual(['A']);
    expect(await screen.findByText('Sent 5 of 7')).toBeInTheDocument();
  });

  // @scenario client-answering :: Sent answer cannot be emptied
  it('says a sent answer cannot be removed and keeps it with the team', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    sendAnswers(link, { 1: ['C'], 2: ['A'], 3: ['C'], 4: ['B'], 5: ['A'] });
    const { puts } = serveLink(link);

    openCard(2);

    await user.click(await screen.findByRole('checkbox', { name: /^A\. Account owner/ }));

    expect(screen.getByText('A sent answer can be changed but not removed')).toBeInTheDocument();
    expect(puts).toEqual([]);
    expect(question(link, 2).sent?.letters).toEqual(['A']);
  });

  // @scenario client-answering :: Remaining question answered later
  it('sends a newly answered question at once and shows "Sent 6 of 7"', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    sendAnswers(link, { 1: ['C'], 2: ['A'], 3: ['C'], 4: ['B'], 5: ['A'] });
    serveLink(link);

    openCard(6);

    expect(await screen.findByText('Sent 5 of 7')).toBeInTheDocument();
    await user.click(radio(/^A\. Accountant/));

    expect(await screen.findByText('Sent 6 of 7')).toBeInTheDocument();
    expect(question(link, 6).sent?.letters).toEqual(['A']);
  });
});
