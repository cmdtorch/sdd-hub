#!/usr/bin/env node
// Contract test of the Hub with sdd-kit 0.10.0 (design.md, "Contract test"; tasks.md 20.2).
//
// It starts nothing itself: the Hub must be running at HUB_URL (default http://localhost:8000), with its database
// migrated. The script
//   1. gets a website session of a test developer from the Hub's own command line (see "Session" below),
//   2. creates two projects through the website API (the second one must see no answers of the first),
//   3. installs sdd-kit 0.10.0 into a temporary git folder (`npx github:cmdtorch/sdd_kit#v0.10.0 install`,
//      needs network access to GitHub and npm),
//   4. writes the change `add-export` with three questions and runs `hub.mjs upload`,
//   5. creates a link with question 1 through the website API and sends the client answer B through the client API,
//   6. runs `hub.mjs status` and `hub.mjs pull`, checks `clarifications.md`, and runs `pull` again.
//
// Session: the website API signs in only by a letter or GitHub, and it has no door for tests. The script asks the
// Hub's command line for a session cookie instead: `uv run python -m hub.cli contract-session --email <e>` run in
// backend/ (the same database settings as the running Hub). Override it with
//   HUB_SESSION=<cookie value>                 a ready `hub_session` cookie value, or
//   HUB_SESSION_COMMAND="<command>"            a shell command printing one, e.g. for the Docker stack:
//       HUB_SESSION_COMMAND="docker compose exec -T app python -m hub.cli contract-session --email contract@example.test"
//
// Other settings: HUB_URL, KIT_SPEC (default github:cmdtorch/sdd_kit#v0.10.0), KEEP_TMP=1 keeps the temporary folder.
// Run: node contract/run.mjs   (Node 22; exit code 0 when the contract holds)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HUB_URL = (process.env.HUB_URL || 'http://localhost:8000').replace(/\/+$/, '');
const KIT_SPEC = process.env.KIT_SPEC || 'github:cmdtorch/sdd_kit#v0.10.0';
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EMAIL = 'contract@example.test';
const CHANGE = 'add-export';
const STAMP = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

const log = (...args) => console.log('[contract]', ...args);

class ContractFailure extends Error {}

function check(condition, message, detail) {
  if (!condition) {
    throw new ContractFailure(`${message}${detail === undefined ? '' : `\n${typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2)}`}`);
  }
}

// ------------------------------------------------------------------------------------------------ website API

function sessionCookie() {
  if (process.env.HUB_SESSION) return process.env.HUB_SESSION.trim();
  const command = process.env.HUB_SESSION_COMMAND;
  const out = command
    ? spawnSync(command, { shell: true, encoding: 'utf8', cwd: REPO })
    : spawnSync('uv', ['run', '--quiet', 'python', '-m', 'hub.cli', 'contract-session', '--email', EMAIL], {
        encoding: 'utf8',
        cwd: join(REPO, 'backend'),
      });
  check(out.status === 0, 'the session command failed', `${out.error ?? ''}${out.stderr ?? ''}`);
  const value = out.stdout.trim().split('\n').pop();
  check(Boolean(value), 'the session command printed no cookie value');
  return value;
}

/**
 * One HTTP request on a new connection (no keep-alive: the kit install between two requests outlasts the server's
 * keep-alive, and a reused closed socket would fail). Resolves to { status, headers, text, json }.
 */
function httpRequest(method, url, headers = {}, body = undefined) {
  const target = new URL(url);
  const transport = target.protocol === 'https:' ? https : http;
  const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
  const allHeaders = { ...headers, connection: 'close' };
  if (payload) Object.assign(allHeaders, { 'content-type': 'application/json', 'content-length': payload.length });
  return new Promise((resolvePromise, reject) => {
    const req = transport.request(target, { method, headers: allHeaders, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          /* not JSON */
        }
        resolvePromise({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', reject);
    req.end(payload);
  });
}

class Web {
  constructor(session) {
    this.cookies = { hub_session: session };
  }

  async request(method, path, body) {
    const headers = {
      accept: 'application/json',
      cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; '),
    };
    if (method !== 'GET' && this.cookies.hub_csrf) headers['x-csrf-token'] = this.cookies.hub_csrf;
    const response = await httpRequest(method, `${HUB_URL}${path}`, headers, body);
    for (const line of response.headers['set-cookie'] ?? []) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      this.cookies[pair.slice(0, at).trim()] = pair.slice(at + 1).trim();
    }
    return response;
  }
}

const clientRequest = (method, path, body) => httpRequest(method, `${HUB_URL}/api/client${path}`, {}, body);

const kitRequest = (token, path) =>
  httpRequest('GET', `${HUB_URL}/api/v1${path}`, { authorization: `Bearer ${token}`, 'x-sdd-hub-api': '1' });

// ------------------------------------------------------------------------------------------------ kit project

const CLARIFICATIONS = `# Clarifications — ${CHANGE}

Depth: light
Answer mode: hub

## Sources

- [desc] Developer description: "Export the sales of a month to a spreadsheet."

## Main round

### Q1. Which file format should the export produce?
Why this is asked: the accountants open the file in different programs.
- A. CSV
- B. XLSX
- C. Both
- X. Other (please specify)

Recommended: A — every spreadsheet opens it

[Answer]:

### Q2. Which period can be exported?
Why this is asked: the description names a month only.
- A. One calendar month
- B. Any date range
- X. Other (please specify)

[Answer]:

### Q3. Who may export the sales?
- A. Accountants only
- B. Every signed-in user
- X. Other (please specify)

[Answer]:
`;

function run(cmd, args, options) {
  const out = spawnSync(cmd, args, { encoding: 'utf8', ...options });
  return { status: out.status, stdout: out.stdout ?? '', stderr: `${out.error ?? ''}${out.stderr ?? ''}` };
}

function installKit(root, env) {
  execFileSync('git', ['init', '-q', '-b', 'main', root]);
  log(`installing sdd-kit (${KIT_SPEC}) into ${root}`);
  const out = run('npx', ['-y', KIT_SPEC, 'install', '--yes', '--skip-openspec', '--target', root], { cwd: root, env });
  check(out.status === 0, 'sdd-kit install failed (network access to GitHub and npm is needed)', out.stdout + out.stderr);
  const kit = JSON.parse(readFileSync(join(root, 'openspec', 'tooling', 'kit.json'), 'utf8'));
  check(kit.kitVersion === '0.10.0', 'sdd-kit 0.10.0 expected', kit);
}

function writeChange(root) {
  const dir = join(root, 'openspec', 'changes', CHANGE);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '.openspec.yaml'), 'schema: clarify\ncreated: 2026-12-17\nx-sdd-kit: 0.10.0\n');
  writeFileSync(join(dir, 'proposal.md'), `# ${CHANGE}\n\nExport the sales of a month.\n`);
  writeFileSync(join(dir, 'clarifications.md'), CLARIFICATIONS);
  return join(dir, 'clarifications.md');
}

function hubCommand(root, env, ...args) {
  const out = run('node', [join(root, 'openspec', 'tooling', 'bin', 'hub.mjs'), ...args, '--json'], { cwd: root, env });
  let json = null;
  try {
    json = JSON.parse(out.stdout);
  } catch {
    /* reported below */
  }
  check(out.status === 0 && json !== null, `hub.mjs ${args.join(' ')} failed`, out.stdout + out.stderr);
  return json;
}

const answerLine = (content, n) => {
  const section = content.split(/^### /m).find((part) => part.startsWith(`Q${n}.`));
  check(section !== undefined, `question ${n} is missing from clarifications.md`);
  return section.split('\n').find((line) => line.startsWith('[Answer]:'));
};

// ------------------------------------------------------------------------------------------------ the scenario

// @scenario kit-api :: Client answer reaches the repository
async function clientAnswerReachesTheRepository(work) {
  const health = await httpRequest('GET', `${HUB_URL}/healthz`).catch((err) => ({ status: 0, text: String(err) }));
  check(health.status === 200, `the Hub does not answer at ${HUB_URL}/healthz`, health.text);

  // A developer's session, then two projects through the website API.
  const web = new Web(sessionCookie());
  const me = await web.request('GET', '/api/web/me');
  check(me.status === 200, 'the test session is not signed in', me.text);
  check(Boolean(web.cookies.hub_csrf), 'no hub_csrf cookie from the website API');
  const created = await web.request('POST', '/api/web/projects', { name: `Lumen CRM contract ${STAMP}` });
  check(created.status === 201, 'creating the project failed', created.text);
  const { project, token } = created.json;
  const other = await web.request('POST', '/api/web/projects', { name: `Second contract ${STAMP}` });
  check(other.status === 201, 'creating the second project failed', other.text);
  log(`projects ${project.slug} and ${other.json.project.slug} created`);

  // sdd-kit 0.10.0 in a temporary project pointed at the Hub; its upload record stays in the temporary folder.
  const root = join(work, 'project');
  const kitTmp = join(work, 'tmp');
  mkdirSync(kitTmp, { recursive: true });
  const env = { ...process.env, TMPDIR: kitTmp, SDD_HUB_URL: HUB_URL, SDD_HUB_TOKEN: token };
  installKit(root, env);
  const file = writeChange(root);

  const upload = hubCommand(root, env, 'upload', '--change', CHANGE);
  log('upload:', JSON.stringify(upload));

  // The developer puts question 1 on a link; the client answers B and sends.
  const path = `/api/web/projects/${encodeURIComponent(project.slug)}/changes/${encodeURIComponent(CHANGE)}`;
  const page = await web.request('GET', path);
  check(page.status === 200, 'the change page of the website API failed after the upload', page.text);
  check(page.json.questions.length === 3, 'the Hub should hold the three uploaded questions', page.json.questions);
  const link = await web.request('POST', `${path}/links`, { name: 'Accountant', questions: [1], files: [] });
  check(link.status === 201, 'creating the link failed', link.text);
  const linkToken = new URL(link.json.link.url).pathname.split('/').pop();
  log(`link ${link.json.link.url} created`);

  const answer = await clientRequest('PUT', `/${linkToken}/questions/1/answer`, { letters: ['B'] });
  check(answer.status === 200, 'the client answer failed', answer.text);
  const sent = await clientRequest('POST', `/${linkToken}/send`);
  check(sent.status === 200, 'sending the client answers failed', sent.text);
  log('client sent B for question 1');

  // The second project sees nothing of the first.
  const otherPending = await kitRequest(other.json.token, '/answers/pending');
  check(otherPending.status === 200 && otherPending.json.changes.length === 0, 'the second project must see no pending answers', otherPending.json);

  // status, then pull.
  const status = hubCommand(root, env, 'status', '--change', CHANGE);
  log('status:', JSON.stringify(status));
  const statusLink = status.links?.find((l) => l.label === 'Accountant');
  check(statusLink?.open === true && statusLink.sent === 1 && statusLink.answered === 1, 'hub.mjs status should show the open link with question 1 answered', status);

  const pull = hubCommand(root, env, 'pull', '--change', CHANGE);
  log('pull:', JSON.stringify(pull));
  check(pull.written?.length === 1 && pull.written[0].question === 1, 'hub.mjs pull should write question 1', pull);
  const content = readFileSync(file, 'utf8');
  check(answerLine(content, 1) === '[Answer]: B (client)', 'question 1 should hold the client answer B', answerLine(content, 1));
  check(answerLine(content, 2) === '[Answer]:', 'question 2 should stay unanswered', answerLine(content, 2));
  check(answerLine(content, 3) === '[Answer]:', 'question 3 should stay unanswered', answerLine(content, 3));

  // A second pull finds nothing pending.
  const again = hubCommand(root, env, 'pull', '--change', CHANGE);
  log('second pull:', JSON.stringify(again));
  check(readFileSync(file, 'utf8') === content, 'the second pull must not change clarifications.md');
  const pending = await kitRequest(token, '/answers/pending');
  check(pending.status === 200 && pending.json.changes.length === 0, 'no answers should stay pending after the pull', pending.json);
  check(again.total === 0 && again.written.length === 0, 'the second pull should find nothing pending', again);
}

const work = mkdtempSync(join(tmpdir(), 'hub-contract-'));
try {
  await clientAnswerReachesTheRepository(work);
  console.log('PASS kit-api :: Client answer reaches the repository');
} catch (err) {
  console.error(`FAIL kit-api :: Client answer reaches the repository\n${err instanceof ContractFailure ? err.message : err.stack}`);
  process.exitCode = 1;
} finally {
  if (process.env.KEEP_TMP === '1') log(`temporary folder kept: ${work}`);
  else rmSync(work, { recursive: true, force: true });
}
