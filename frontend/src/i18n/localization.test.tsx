import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../test/mockFetch';
import { renderApp, renderWithProviders } from '../test/renderApp';
import { LANGUAGE_STORAGE_KEY, useFormatDate } from '.';
import { LanguageSwitcher } from './LanguageSwitcher';

const developer = { id: 'u1', name: 'Anna Petrova', email: 'anna@lumen.dev', role: 'developer' };

function setBrowserLanguages(languages: string[]) {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(languages);
}

/** A stand-in for the client link page: a translated text, the open-until date, a draft and the switcher. */
function LinkPageProbe() {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const [draft, setDraft] = useState('');
  return (
    <main>
      <LanguageSwitcher />
      <p>{t('client.link.openUntil', { date: formatDate(new Date(2026, 11, 19)) })}</p>
      <label>
        {t('client.question.note')}
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} />
      </label>
    </main>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  mockFetch({ 'GET /api/web/me': { body: developer } });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('default language from the browser', () => {
  // @scenario localization :: Russian browser
  it('shows the page in Russian when the browser prefers "ru-RU, en"', async () => {
    setBrowserLanguages(['ru-RU', 'en']);

    const { i18n } = renderApp({ path: '/projects' });

    expect(i18n.language).toBe('ru');
    expect(screen.getByRole('heading', { level: 1, name: 'Проекты' })).toBeInTheDocument();
    expect(screen.getByText('Один проект — один токен для кита в репозитории.')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ru');
  });

  // @scenario localization :: Unsupported browser language
  it('shows the page in English when the browser prefers only "de-DE"', () => {
    setBrowserLanguages(['de-DE']);

    const { i18n } = renderApp({ path: '/projects' });

    expect(i18n.language).toBe('en');
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByText('One project — one token for the kit in the repository.')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('three interface languages', () => {
  // @scenario localization :: Dates follow the language
  it('writes the open-until date in English as "Link open until 19 December"', () => {
    renderWithProviders(<LinkPageProbe />, { languages: ['en-US'] });

    expect(screen.getByText('Link open until 19 December')).toBeInTheDocument();
  });

  it('writes the same date in Russian and Azerbaijani', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LinkPageProbe />, { languages: ['ru-RU'] });

    expect(screen.getByText('Ссылка открыта до 19 декабря')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'AZ' }));
    expect(screen.getByText('Keçid 19 dekabr tarixinədək açıqdır')).toBeInTheDocument();
  });
});

describe('language switch', () => {
  // @scenario localization :: Client switches language
  it('switches a Russian link page to English at once, keeps the draft and remembers the choice', async () => {
    const user = userEvent.setup();
    setBrowserLanguages(['ru-RU', 'ru']);
    const first = renderWithProviders(<LinkPageProbe />, { languages: ['ru-RU', 'ru'] });

    expect(screen.getByText('Ссылка открыта до 19 декабря')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Комментарий' }), 'Logo in SVG');

    await user.click(screen.getByRole('button', { name: 'EN' }));

    expect(screen.getByText('Link open until 19 December')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('Logo in SVG');
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'RU' })).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    // Opening the link again in the same browser: the browser still prefers Russian.
    first.unmount();
    const second = renderWithProviders(<LinkPageProbe />, { languages: ['ru-RU', 'ru'] });

    expect(second.i18n.language).toBe('en');
    expect(screen.getByText('Link open until 19 December')).toBeInTheDocument();
  });

  // @scenario localization :: Developer switches language
  it('shows the developer pages in Azerbaijani after pressing "AZ" on "My projects"', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/projects', languages: ['en'] });
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();

    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('button', { name: 'AZ' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Layihələr' })).toBeInTheDocument();
    expect(screen.getByText('Bir layihə — repozitoriyada kit üçün bir token.')).toBeInTheDocument();
    expect(within(header).getByRole('group', { name: 'İnterfeys dili' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('az');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('az');
  });
});
