import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { renderWithProviders } from '../test/renderApp';
import { TOKEN, closeLink, makeLink, question, serveLink, type FakeLink } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function openReview(languages: string[] = ['en']) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path: `/l/${TOKEN}/review`, languages },
  );
}

/** Questions 1, 2, 4, 5 and 7 answered; question 3 awaits confirmation of the team answer; question 6 has no answer. */
function fiveOfSeven(): FakeLink {
  const link = makeLink();
  question(link, 1).draft = { letters: ['C'], other: null, note: null };
  question(link, 2).draft = { letters: ['A', 'B', 'X'], other: 'finance director', note: null };
  question(link, 4).draft = { letters: ['B'], other: null, note: null };
  question(link, 5).draft = { letters: ['A'], other: null, note: null };
  question(link, 7).draft = { letters: ['B'], other: null, note: null };
  return link;
}

/** The review items, one per question. */
function items() {
  return within(screen.getByRole('list', { name: 'Check your answers' })).getAllByRole('listitem');
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client review and send', () => {
  it('lists every question with its answer, "No answer" or the team answer awaiting confirmation', async () => {
    serveLink(fiveOfSeven());
    openReview();

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your answers' })).toBeInTheDocument();
    expect(items()).toHaveLength(7);
    expect(items()[0]).toHaveTextContent('Question 1');
    expect(items()[0]).toHaveTextContent('In which format does your accounting want the invoice export?');
    expect(items()[0]).toHaveTextContent('C. CSV');
    expect(items()[1]).toHaveTextContent('A. Account owner; B. Accountant; Other: finance director');
    expect(items()[2]).toHaveTextContent('Awaiting your confirmation');
    expect(items()[5]).toHaveTextContent('No answer');
    expect(screen.getByText('Answers will go to Anna Petrova')).toBeInTheDocument();
  });

  // @scenario client-answering :: Partial send
  it('sends the 5 answered questions and returns to the link page with "Sent 5 of 7"', async () => {
    const user = userEvent.setup();
    const link = fiveOfSeven();
    const { sends, puts } = serveLink(link);
    openReview();

    await user.click(await screen.findByRole('button', { name: /Send answers \(5 of 7\)/ }));

    expect(await screen.findByText('Sent 5 of 7')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/l/${TOKEN}$`));
    expect(sends).toHaveLength(1);
    expect(puts).toHaveLength(0);
    expect(link.questions.filter((q) => q.sent).map((q) => q.number)).toEqual([1, 2, 4, 5, 7]);
  });

  // @scenario client-answering :: Send disabled without answers
  it('disables "Send answers (0 of 7)" while no question is answered', async () => {
    const { sends } = serveLink(makeLink());
    openReview();

    const send = await screen.findByRole('button', { name: /Send answers \(0 of 7\)/ });
    expect(send).toBeDisabled();
    await userEvent.setup().click(send);
    expect(sends).toHaveLength(0);
  });

  // @scenario client-answering :: Partial send warning
  it('warns about the question without an answer and the team answer awaiting confirmation', async () => {
    serveLink(fiveOfSeven());
    openReview();

    expect(
      await screen.findByText(
        'One question without an answer and one team answer awaiting your confirmation. You can send now and come back later while the link is open.',
      ),
    ).toBeInTheDocument();
  });

  it('shows no warning when every question is answered', async () => {
    const link = fiveOfSeven();
    question(link, 3).draft = { letters: ['C'], other: null, note: null };
    question(link, 6).draft = { letters: ['A'], other: null, note: null };
    serveLink(link);
    openReview();

    expect(await screen.findByRole('button', { name: /Send answers \(7 of 7\)/ })).toBeEnabled();
    expect(screen.queryByText(/You can send now/)).not.toBeInTheDocument();
  });

  it('writes the warning in Russian', async () => {
    serveLink(fiveOfSeven());
    openReview(['ru']);

    expect(
      await screen.findByText(
        'Один вопрос без ответа и один ответ команды ждёт вашего подтверждения. Можно отправить сейчас и вернуться позже — пока ссылка открыта.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Отправить ответы \(5 из 7\)/ })).toBeInTheDocument();
  });

  // @scenario client-answering :: Review item opens its question
  it('opens the card of question 2 when the client presses it', async () => {
    const user = userEvent.setup();
    serveLink(fiveOfSeven());
    openReview();

    await screen.findByRole('heading', { level: 1, name: 'Check your answers' });
    await user.click(within(items()[1]).getByRole('link'));

    expect(await screen.findByText('Question 2 of 7')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/q/2`);
  });

  // @scenario client-answering :: Back to questions
  it('"Back to questions" opens the link page', async () => {
    const user = userEvent.setup();
    serveLink(fiveOfSeven());
    openReview();

    await user.click(await screen.findByRole('link', { name: 'Back to questions' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/l/${TOKEN}$`));
  });

  // @scenario client-answering :: Link closes while the client answers
  it('shows "Answers closed" when the link closed before "Send" and sends nothing', async () => {
    const user = userEvent.setup();
    const link = fiveOfSeven();
    const { sends } = serveLink(link);
    openReview();

    const send = await screen.findByRole('button', { name: /Send answers \(5 of 7\)/ });
    closeLink(link, 'manual', '2026-12-18T09:00:00+00:00', 'Anna Petrova');
    await user.click(send);

    expect(await screen.findByRole('heading', { name: 'Answers closed' })).toBeInTheDocument();
    expect(sends).toHaveLength(1);
    expect(link.questions.some((q) => q.sent)).toBe(false);
  });
});
