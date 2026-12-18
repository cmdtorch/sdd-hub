// `npm run e2e:serve`: the Hub for the E2E tests. Migrates the empty database `sdd-hub-e2e`, then
// runs uvicorn on port 8100 serving the API and the built frontend (`cd frontend && npm run build`
// first). The database password comes from the repository-root `.env.local` (read by the backend).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const backend = join(root, 'backend');
const dist = join(root, 'frontend', 'dist');
const hub = JSON.parse(readFileSync(join(here, 'hub-env.json'), 'utf8'));

if (!existsSync(join(dist, 'index.html'))) {
  console.error('e2e:serve: frontend/dist is missing; build it first: cd frontend && npm run build');
  process.exit(1);
}

const env = {
  ...process.env,
  DB_NAME: hub.dbName,
  FRONTEND_DIST: dist,
  BLOB_DIR: mkdtempSync(join(tmpdir(), 'hub-e2e-blobs-')),
  HUB_BASE_URL: `http://localhost:${hub.port}`,
  ADMIN_EMAIL: hub.adminEmail,
  SESSION_SECRET: hub.sessionSecret,
};
delete env.DATABASE_URL;

const migrate = spawnSync('uv', ['run', 'alembic', 'upgrade', 'head'], { cwd: backend, env, stdio: 'inherit' });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const server = spawn('uv', ['run', 'uvicorn', 'hub.main:app', '--port', String(hub.port)], {
  cwd: backend,
  env,
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 0));
