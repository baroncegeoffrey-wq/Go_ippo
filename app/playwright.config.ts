// Tests end-to-end : un vrai navigateur (Chromium, format téléphone) ouvre l'appli en ligne et suit un parcours.
// Adresse du site à tester : BASE_URL (préprod Netlify, prod, ou un build local servi sur localhost).
// CHROMIUM_PATH : un Chromium déjà installé, si on ne peut pas télécharger celui de Playwright.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  retries: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://deploy-preview-1--go-ippo.netlify.app',
    ...devices['Pixel 7'],
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ...(process.env.CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.CHROMIUM_PATH } } : {}),
  },
});
