// Tests unitaires (tests/unit) et d'intégration (tests/integration) avec Vitest.
// Les tests end-to-end (tests/e2e) tournent avec Playwright : voir playwright.config.ts.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20000,
  },
});
