// Test data for the E2E tests (openspec/protocols/e2e.md §5): every test creates its own users,
// projects, teams, changes and links with unique names, so tests run in parallel on one database.
// - users and sessions: `python -m hub.cli contract-session` on the Hub's machine (same settings as
//   the server started by `npm run e2e:serve`);
// - projects, teams, links: the website API with the user's session cookie and CSRF header;
// - changes with questions: the kit API with the project token;
// - client answers: the client API with the link token.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { request, type APIRequestContext, type BrowserContext } from '@playwright/test';
import hub from '../hub-env.json';

const backend = join(__dirname, '..', '..', 'backend');

export const configuredAdminEmail = hub.adminEmail;

export const baseURL = process.env.E2E_BASE_URL || `http://localhost:${hub.port}`;

/** A short unique suffix for names and emails. */
export function uid(): string {
  return `${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;
}

async function ok<T>(response: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!response.ok()) throw new Error(`${what}: ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? (undefined as T) : ((await response.json()) as T);
}

/** The website API as one signed-in user: the session cookie, and the CSRF header on writes. */
export class WebApi {
  private constructor(
    readonly api: APIRequestContext,
    private readonly csrf: string,
  ) {}

  static async open(cookie: string): Promise<WebApi> {
    const api = await request.newContext({
      baseURL,
      storageState: {
        cookies: [
          {
            name: 'hub_session',
            value: cookie,
            domain: new URL(baseURL).hostname,
            path: '/',
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: 'Lax',
          },
        ],
        origins: [],
      },
    });
    await ok(await api.get('/api/web/me'), 'GET /api/web/me');
    const state = await api.storageState();
    const csrf = state.cookies.find((c) => c.name === 'hub_csrf')?.value;
    if (!csrf) throw new Error('no hub_csrf cookie after GET /api/web/me');
    return new WebApi(api, csrf);
  }

  async get<T = any>(path: string): Promise<T> {
    return ok<T>(await this.api.get(path), `GET ${path}`);
  }

  async post<T = any>(path: string, data?: unknown): Promise<T> {
    return ok<T>(await this.api.post(path, { data: data ?? {}, headers: { 'X-CSRF-Token': this.csrf } }), `POST ${path}`);
  }

  async put<T = any>(path: string, data: unknown): Promise<T> {
    return ok<T>(await this.api.put(path, { data, headers: { 'X-CSRF-Token': this.csrf } }), `PUT ${path}`);
  }
}

export interface HubUser {
  id: string;
  email: string;
  name: string;
  cookie: string;
  web: WebApi;
}

/** A user with an open session, created on the Hub's command line (a developer unless `role` is admin).
 * `fixedEmail` reuses one address (the configured administrator `hub-env.json` names). */
export async function createUser(
  name: string,
  role: 'developer' | 'admin' = 'developer',
  fixedEmail?: string,
): Promise<HubUser> {
  const local = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'user';
  const email = fixedEmail ?? `${local}.${uid()}@e2e.example.test`;
  const run = spawnSync(
    'uv',
    ['run', '--quiet', 'python', '-m', 'hub.cli', 'contract-session', '--email', email, '--name', name, '--role', role],
    {
      cwd: backend,
      encoding: 'utf8',
      env: { ...process.env, DB_NAME: hub.dbName, SESSION_SECRET: hub.sessionSecret, ADMIN_EMAIL: hub.adminEmail },
    },
  );
  if (run.status !== 0) throw new Error(`hub.cli contract-session failed: ${run.stderr}`);
  const cookie = run.stdout.trim().split('\n').pop()!.trim();
  const web = await WebApi.open(cookie);
  const me = await web.get<{ id: string }>('/api/web/me');
  return { id: me.id, email, name, cookie, web };
}

/** Signs the browser context in as `user` (its session cookie). */
export async function signIn(context: BrowserContext, user: HubUser): Promise<void> {
  await context.addCookies([{ name: 'hub_session', value: user.cookie, url: baseURL, httpOnly: true, sameSite: 'Lax' }]);
}

export interface HubProject {
  slug: string;
  name: string;
  token: string;
}

/** A project created through the website API by `owner`. */
export async function createProject(owner: HubUser, name: string): Promise<HubProject> {
  const body = await owner.web.post('/api/web/projects', { name });
  return { slug: body.project.slug, name: body.project.name, token: body.token };
}

export async function addProjectMember(owner: HubUser, project: HubProject, member: HubUser): Promise<void> {
  await owner.web.post(`/api/web/projects/${encodeURIComponent(project.slug)}/members`, { userId: member.id });
}

export interface HubTeam {
  id: string;
  name: string;
}

/** A team with members, created by an administrator. */
export async function createTeam(admin: HubUser, name: string, members: HubUser[] = []): Promise<HubTeam> {
  const body = await admin.web.post('/api/web/admin/teams', { name });
  const team = { id: String(body.team.id), name: body.team.name };
  for (const member of members) await admin.web.post(`/api/web/admin/teams/${team.id}/members`, { userId: member.id });
  return team;
}

/** Opens `project` to exactly `teams` (administrator). */
export async function setProjectTeams(admin: HubUser, project: HubProject, teams: HubTeam[]): Promise<void> {
  await admin.web.put(`/api/web/admin/projects/${encodeURIComponent(project.slug)}/teams`, {
    teamIds: teams.map((t) => t.id),
  });
}

// --- kit API ---------------------------------------------------------------------------------

export interface KitQuestion {
  number: number;
  round?: string;
  text: string;
  why?: string | null;
  multiple?: boolean;
  options: { letter: string; text: string }[];
  recommended?: string | null;
  answer?: string;
  followUpOf?: number[];
}

export interface KitFile {
  path: string;
  content: Buffer;
}

function kitHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, 'X-SDD-Hub-API': '1', Accept: 'application/json' };
}

async function sha256(data: Buffer): Promise<string> {
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(data).digest('hex');
}

/** The kit uploads change `change` with its questions and files (and the file contents the Hub misses). */
export async function uploadChange(
  project: HubProject,
  change: string,
  questions: KitQuestion[],
  files: KitFile[] = [],
): Promise<void> {
  const api = await request.newContext({ baseURL });
  try {
    const listed = await Promise.all(
      files.map(async (f) => ({ path: f.path, sha256: await sha256(f.content), size: f.content.length, content: f.content })),
    );
    const body = await ok<{ missing: string[] }>(
      await api.post(`/api/v1/changes/${encodeURIComponent(change)}/upload`, {
        headers: kitHeaders(project.token),
        data: {
          branch: `feature/${change}`,
          schema: 'clarify',
          kitVersion: '0.10.0',
          files: listed.map(({ path, sha256, size }) => ({ path, sha256, size })),
          questions: questions.map((q) => ({
            round: 'Main',
            why: null,
            multiple: false,
            recommended: null,
            answer: '',
            followUpOf: [],
            ...q,
          })),
        },
      }),
      'kit upload',
    );
    for (const file of listed.filter((f) => body.missing.includes(f.sha256))) {
      await ok(
        await api.put(`/api/v1/blobs/${file.sha256}`, {
          headers: { ...kitHeaders(project.token), 'Content-Type': 'application/octet-stream' },
          data: file.content,
        }),
        `kit blob ${file.path}`,
      );
    }
  } finally {
    await api.dispose();
  }
}

/** The kit's pending answers of the project (`GET /api/v1/answers/pending`). */
export async function kitPendingAnswers(
  project: HubProject,
): Promise<{ changes: { change: string; questions: { number: number; answerId: string }[] }[] }> {
  const api = await request.newContext({ baseURL });
  try {
    return await ok(await api.get('/api/v1/answers/pending', { headers: kitHeaders(project.token) }), 'kit pending');
  } finally {
    await api.dispose();
  }
}

// --- links and the client API ------------------------------------------------------------------

export interface HubLink {
  id: string;
  name: string;
  url: string;
  /** The client page path, `/l/{token}`. */
  path: string;
  token: string;
}

/** A client link created through the website API by `author`. */
export async function createLink(
  author: HubUser,
  project: HubProject,
  change: string,
  name: string,
  questions: number[],
  files: string[] = [],
): Promise<HubLink> {
  const body = await author.web.post(
    `/api/web/projects/${encodeURIComponent(project.slug)}/changes/${encodeURIComponent(change)}/links`,
    { name, questions, files },
  );
  const url: string = body.link.url;
  const path = new URL(url).pathname;
  return { id: String(body.link.id), name: body.link.name, url, path, token: decodeURIComponent(path.split('/')[2]) };
}

/** The client saves draft answers through the client API (nothing is sent yet). */
export async function clientSaves(link: HubLink, answers: Record<number, string[]>): Promise<void> {
  const api = await request.newContext({ baseURL });
  try {
    for (const [number, letters] of Object.entries(answers)) {
      await ok(
        await api.put(`/api/client/${encodeURIComponent(link.token)}/questions/${number}/answer`, { data: { letters } }),
        `client answer ${number}`,
      );
    }
  } finally {
    await api.dispose();
  }
}

/** The client saves the answers and sends them, through the client API. */
export async function clientSends(link: HubLink, answers: Record<number, string[]>): Promise<void> {
  await clientSaves(link, answers);
  const api = await request.newContext({ baseURL });
  try {
    await ok(await api.post(`/api/client/${encodeURIComponent(link.token)}/send`, { data: {} }), 'client send');
  } finally {
    await api.dispose();
  }
}

/** Closes a link through the website API. */
export async function closeLink(user: HubUser, link: HubLink): Promise<void> {
  await user.web.post(`/api/web/links/${link.id}/close`, { confirm: true });
}
