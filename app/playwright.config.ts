// Tests end-to-end : un vrai navigateur (Chromium, format téléphone) ouvre l'appli en ligne et suit un parcours.
// Par défaut sur la préprod (prévisualisation Netlify). Autre adresse : BASE_URL=https://kill-km.netlify.app
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  retries: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://deploy-preview-2--kill-km.netlify.app',
    ...devices['Pixel 7'],
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
