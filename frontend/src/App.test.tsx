import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppProviders } from './app/AppProviders';
import { AppRoutes } from './app/AppRoutes';
import { MemoryRouter } from 'react-router-dom';

describe('App shell', () => {
  it('renders the home route inside the providers', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole('heading', { name: 'Hub' })).toBeInTheDocument();
  });

  it('shows the not-found page for an unknown address', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/no-such-page']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole('heading', { name: '404' })).toBeInTheDocument();
  });
});
