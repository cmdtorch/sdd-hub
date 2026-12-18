import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { i18n as I18n } from 'i18next';
import { useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from '../i18n';

export interface AppProvidersProps {
  children: ReactNode;
  /** An i18n instance to use (tests); by default one is created from the browser. */
  i18n?: I18n;
}

export function AppProviders({ children, i18n }: AppProvidersProps) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [ownI18n] = useState(() => i18n ?? createI18n());
  return (
    <I18nextProvider i18n={i18n ?? ownI18n}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nextProvider>
  );
}
