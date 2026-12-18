import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { renderWithProviders } from '../test/renderApp';
import { TOKEN, makeLink, question, serveLink } from './testData';

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function openPreview(path = `/l/${TOKEN}?preview=1`) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages: ['en'] },
  );
}

const NOTICE = 'Preview: this is how the client sees the link. Nothing can be changed or sent here.';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client page preview ("Open as client")', () => {
  // @scenario change-tracking :: Open as client
  it('shows the link as the client sees it, keeps the preview across pages, and never writes', async () => {
    const user = userEvent.setup();
    const link = makeLink();
    question(link, 1).draft = { letters: ['B'], other: null, note: 'by Friday' };
    const before = JSON.stringify(link);
    const { puts, sends, fetchMock } = serveLink(link);
    const view = openPreview();

    // The link page as the client sees it, with the preview notice.
    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    expect(screen.getByText('Answered 1 of 7')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'All questions' });
    const first = within(list).getAllByRole('link')[0];
    expect(first).toHaveAttribute('href', `/l/${TOKEN}/q/1?preview=1`);

    // The card: the draft shows, but no option, field or confirm button can change it.
    await user.click(first);
    expect(await screen.findByText('Question 1 of 7')).toBeInTheDocument();
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Excel/ })).toBeChecked();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Note' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /CSV/ }));
    expect(screen.getByRole('radio', { name: /Excel/ })).toBeChecked();

    // Moving on keeps the preview.
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/q/2?preview=1`);
    for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();

    await user.click(screen.getByRole('link', { name: /All questions/ }));
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}?preview=1`);

    // The team answer of question 3 cannot be confirmed.
    await user.click(within(screen.getByRole('list', { name: 'All questions' })).getAllByRole('link')[2]);
    expect(await screen.findByText('Question 3 of 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm answer C/ })).toBeDisabled();

    // The review page (where "Next" on the last card leads): "Send" is disabled.
    view.unmount();
    openPreview(`/l/${TOKEN}/review?preview=1`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your answers' })).toBeInTheDocument();
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    const send = screen.getByRole('button', { name: /Send answers \(1 of 7\)/ });
    expect(send).toBeDisabled();
    await user.click(send);

    // Nothing was written: no PUT or POST, and the client's draft is unchanged.
    expect(puts).toHaveLength(0);
    expect(sends).toHaveLength(0);
    expect(fetchMock.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
    expect(JSON.stringify(link)).toBe(before);
  });

  it('shows no preview notice on the client address without preview', async () => {
    serveLink(makeLink());
    openPreview(`/l/${TOKEN}`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });
});
