import { vi } from 'vitest';

export interface MockResponse {
  status?: number;
  body?: unknown;
}

type Handler = MockResponse | ((init: RequestInit | undefined) => MockResponse);

/**
 * Replaces global fetch with a table of `"METHOD /path"` handlers. An unknown request answers 404.
 * Returns the mock so a test can read the calls.
 */
export function mockFetch(routes: Record<string, Handler>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const method = (init?.method ?? 'GET').toUpperCase();
    const handler = routes[`${method} ${path}`];
    const response = typeof handler === 'function' ? handler(init) : (handler ?? { status: 404, body: { error: { code: 'not_found', message: 'Not found' } } });
    const status = response.status ?? 200;
    const body = response.body === undefined ? null : JSON.stringify(response.body);
    return new Response(status === 204 ? null : body, {
      status,
      headers: body === null ? {} : { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}
