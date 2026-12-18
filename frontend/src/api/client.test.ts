import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../test/mockFetch';
import {
  ApiError,
  ConflictError,
  CSRF_COOKIE,
  CSRF_HEADER,
  NetworkError,
  NotFoundError,
  UnauthorizedError,
  clientApi,
  webApi,
} from './client';

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = `${CSRF_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
});

describe('website API client', () => {
  it('reads JSON with the session cookie and no CSRF header on GET', async () => {
    const fetch = mockFetch({ 'GET /api/web/projects?q=crm': { body: [{ id: 'p1', name: 'Lumen CRM' }] } });

    const projects = await webApi.get<{ id: string; name: string }[]>('/projects', { query: { q: 'crm' } });

    expect(projects).toEqual([{ id: 'p1', name: 'Lumen CRM' }]);
    const init = fetch.mock.calls[0][1]!;
    expect(init.credentials).toBe('same-origin');
    expect(new Headers(init.headers).get(CSRF_HEADER)).toBeNull();
    expect(new Headers(init.headers).get('Accept')).toBe('application/json');
  });

  it('sends JSON with the CSRF token from the cookie on a change', async () => {
    document.cookie = `${CSRF_COOKIE}=tok-123; path=/`;
    const fetch = mockFetch({ 'POST /api/web/projects': { status: 201, body: { id: 'p9', name: 'Склад Pro' } } });

    const created = await webApi.post<{ id: string; name: string }>('/projects', { name: 'Склад Pro' });

    expect(created).toEqual({ id: 'p9', name: 'Склад Pro' });
    const init = fetch.mock.calls[0][1]!;
    const headers = new Headers(init.headers);
    expect(headers.get(CSRF_HEADER)).toBe('tok-123');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe('{"name":"Склад Pro"}');
  });

  it('returns undefined for 204 No Content', async () => {
    mockFetch({ 'DELETE /api/web/teams/t1': { status: 204 } });
    await expect(webApi.delete('/teams/t1')).resolves.toBeUndefined();
  });

  it('turns 401 into UnauthorizedError', async () => {
    mockFetch({ 'GET /api/web/me': { status: 401, body: { error: { code: 'unauthorized', message: 'Sign in' } } } });

    const error = await webApi.get('/me').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'unauthorized', message: 'Sign in' });
  });

  it('turns 404 into NotFoundError', async () => {
    mockFetch({});
    const error = await webApi.get('/projects/nope').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundError);
    expect(error).toMatchObject({ status: 404, code: 'not_found', message: 'Not found' });
  });

  it('turns 409 into ConflictError with the body', async () => {
    const body = { error: { code: 'email_taken', message: 'A user with this email exists', field: 'email' } };
    mockFetch({ 'POST /api/web/users': { status: 409, body } });

    const error = await webApi.post('/users', { email: 'anna@lumen.dev' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({ status: 409, code: 'email_taken', field: 'email', body });
  });

  it('reads a FastAPI "detail" message and keeps other statuses as ApiError', async () => {
    mockFetch({ 'PATCH /api/web/teams/t1': { status: 422, body: { detail: 'Name is required' } } });

    const error = await webApi.patch('/teams/t1', { name: '' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({ status: 422, code: 'http_422', message: 'Name is required' });
  });

  it('turns a failed request into NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const error = await webApi.get('/me').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
  });
});

describe('client link API', () => {
  it('addresses /api/client/<token> without the CSRF header', async () => {
    document.cookie = `${CSRF_COOKIE}=tok-123; path=/`;
    const fetch = mockFetch({ 'POST /api/client/ab_c-9/answers': { body: { sent: 2 } } });

    const result = await clientApi('ab_c-9').post<{ sent: number }>('/answers', { answers: [] });

    expect(result).toEqual({ sent: 2 });
    expect(new Headers(fetch.mock.calls[0][1]!.headers).get(CSRF_HEADER)).toBeNull();
  });

  it('encodes the token', async () => {
    const fetch = mockFetch({ 'GET /api/client/a%2Fb': { body: {} } });
    await clientApi('a/b').get('');
    expect(fetch.mock.calls[0][0]).toBe('/api/client/a%2Fb');
  });
});
