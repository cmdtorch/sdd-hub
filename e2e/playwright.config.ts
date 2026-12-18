import { defineConfig, devices } from '@playwright/test';
import hub from './hub-env.json';

const url = process.env.E2E_BASE_URL;
const local = `http://localhost:${hub.port}`;

export default defineConfig({
  testDir: './tests',
  retries: 0,
  timeout: 60_000,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], locale: 'en-GB' } }],
  use: { baseURL: url || local, trace: 'retain-on-failure' },
  webServer: url
    ? undefined
    : { command: 'npm run e2e:serve', url: `${local}/healthz`, reuseExistingServer: true, timeout: 120_000 },
});
