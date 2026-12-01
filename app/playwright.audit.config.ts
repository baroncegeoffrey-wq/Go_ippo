// Audit visuel (tests/audit) : téléphone et ordinateur. Lancé par .github/workflows/audit.yml.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/audit',
  timeout: 240000,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:4321' },
  projects: [
    { name: 'telephone', use: { ...devices['Pixel 7'], deviceScaleFactor: 1.5 } },
    { name: 'ordinateur', use: { viewport: { width: 1440, height: 900 } } },
  ],
});
