import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { LANGUAGE_STORAGE_KEY } from '../i18n';
import { renderWithProviders } from '../test/renderApp';
import { TOKEN, makeLink, question, sendAnswers, serveLink } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(languages: string[] = ['en'], path = `/l/${TOKEN}`) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages },
  );
}

/** The "All questions" list items, as their text. */
function listItems() {
  const list = screen.getByRole('list', { name: 'All questions' });
  return within(list).getAllByRole('listitem');
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client link page', () => {
  // @scenario client-answering :: Link page before sending
  it('shows the project, link, author, progress, estimate, open-until date and where to continue', async () => {
    const link = makeLink();
    question(link, 1).draft = { letters: ['B'], other: null, note: null };
    serveLink(link);

    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.getByText('Questions on project Lumen CRM')).toBeInTheDocument();
    expect(screen.getByText('Sent by Anna Petrova · 12 December')).toBeInTheDocument();
    expect(screen.getByText('Answered 1 of 7')).toBeInTheDocument();
    expect(screen.getByText('≈ 7 min')).toBeInTheDocument();
    expect(screen.getByText('Link open until 19 December')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue from question 2' })).toHaveAttribute('href', `/l/${TOKEN}/q/2`);
    expect(
      screen.getByText('Answers are saved as a draft — you can stop and come back by this same link. The team will see them after you send them.'),
    ).toBeInTheDocument();

    // "Materials" lists the chosen file; "All questions" lists each question with its state.
    const materials = screen.getByRole('list', { name: 'Materials' });
    expect(within(materials).getByRole('link', { name: /Roles\.md/ })).toHaveAttribute(
      'href',
      `/l/${TOKEN}/files/sources/Roles.md`,
    );
    expect(within(materials).getByText('Text · 2 KB')).toBeInTheDocument();
    const states = listItems().map((item) => item.querySelector('.client-question-item__state')?.textContent);
    expect(states).toEqual([
      'Answered',
      'No answer',
      'Awaiting your confirmation',
      'No answer',
      'Awaiting your confirmation',
      'No answer',
      'No answer',
    ]);
    expect(listItems()[0]).toHaveTextContent('In which format does your accounting want the invoice export?');
  });

  // @scenario client-answering :: Continue from the first unanswered question
  it('continues from question 3 when questions 1 and 2 have answers', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    question(link, 1).draft = { letters: ['B'], other: null, note: null };
    question(link, 2).draft = { letters: ['A', 'B'], other: null, note: null };
    serveLink(link);

    open();

    await user.click(await screen.findByRole('link', { name: 'Continue from question 3' }));

    expect(await screen.findByText('Question 3 of 7')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'How often do you need the export?' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/q/3`);
  });

  // @scenario client-answering :: Link page after sending
  it('shows "Sent 5 of 7", that changes reach the team at once, and "Answer the remaining 2"', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    sendAnswers(link, { 1: ['B'], 2: ['A'], 3: ['C'], 4: ['B'], 5: ['A'] });
    serveLink(link);

    open();

    expect(await screen.findByText('Sent 5 of 7')).toBeInTheDocument();
    expect(screen.queryByText(/^Answered \d/)).not.toBeInTheDocument();
    expect(screen.getByText('Answers sent. While the link is open, every change goes to the team at once.')).toBeInTheDocument();
    const remaining = screen.getByRole('link', { name: 'Answer the remaining 2' });
    expect(screen.queryByRole('link', { name: /Continue from/ })).not.toBeInTheDocument();
    expect(listItems()[0].querySelector('.client-question-item__state')).toHaveTextContent('Sent');

    await user.click(remaining);
    expect(await screen.findByText('Question 6 of 7')).toBeInTheDocument();
  });

  // @scenario client-answering :: Question list opens a question
  it('opens the card of question 4 from "All questions"', async () => {
    const user = userEvent.setup();
    serveLink(makeLink());

    open();

    await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' });
    await user.click(within(listItems()[3]).getByRole('link'));

    expect(await screen.findByText('Question 4 of 7')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Which invoice statuses go into the export?' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/q/4`);
  });

  it('writes the author line without a name when the link has no author', async () => {
    serveLink(makeLink({ author: null }));

    open();

    expect(await screen.findByText('Sent on 12 December')).toBeInTheDocument();
  });
});

describe('client link page languages', () => {
  // @scenario localization :: Client switches language
  it('switches a Russian link page to English at once, keeps the draft and remembers the choice', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    question(link, 1).draft = { letters: ['B'], other: null, note: null };
    const { fetchMock } = serveLink(link);

    const first = open(['ru-RU']);

    expect(await screen.findByText('Отвечено 1 из 7')).toBeInTheDocument();
    expect(screen.getByText('Ссылка открыта до 19 декабря')).toBeInTheDocument();
    const callsBefore = fetchMock.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'EN' }));

    expect(screen.getByText('Answered 1 of 7')).toBeInTheDocument();
    expect(screen.getByText('Link open until 19 December')).toBeInTheDocument();
    expect(listItems()[0].querySelector('.client-question-item__state')).toHaveTextContent('Answered');
    expect(fetchMock.mock.calls.length).toBe(callsBefore);
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    first.unmount();
    open(['ru-RU']);
    expect(await screen.findByText('Answered 1 of 7')).toBeInTheDocument();
  });

  // @scenario localization :: Client page in Azerbaijani
  it('shows every interface text in Azerbaijani and the questions as uploaded', async () => {
    serveLink(makeLink());

    open(['az']);

    expect(await screen.findByText('Lumen CRM layihəsi üzrə suallar')).toBeInTheDocument();
    expect(screen.getByText('Göndərən: Anna Petrova · 12 dekabr')).toBeInTheDocument();
    expect(screen.getByText('Cavablandırılıb: 0 / 7')).toBeInTheDocument();
    expect(screen.getByText('Keçid 19 dekabr tarixinədək açıqdır')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Davam edin: sual 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Materiallar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bütün suallar' })).toBeInTheDocument();
    expect(screen.getByText('How often do you need the export?')).toBeInTheDocument();
    expect(screen.queryByText(/Answered|Continue|Materials|All questions/)).not.toBeInTheDocument();
  });
});
