import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../app/AppProviders';
import { AppRoutes } from '../app/AppRoutes';
import { createI18n } from '../i18n';

export interface RenderOptions {
  /** The browser's preferred languages; default: navigator.languages. */
  languages?: readonly string[];
  /** Address to open. */
  path?: string;
}

/** Renders a component inside the app providers with a fresh i18n instance. */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
  const i18n = createI18n({ languages: options.languages, storage: window.localStorage });
  const result = render(
    <AppProviders i18n={i18n}>
      <MemoryRouter initialEntries={[options.path ?? '/']}>{ui}</MemoryRouter>
    </AppProviders>,
  );
  return { ...result, i18n };
}

/** Renders the whole route tree at `path`. */
export function renderApp(options: RenderOptions = {}) {
  return renderWithProviders(<AppRoutes />, options);
}
