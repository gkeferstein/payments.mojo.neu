import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E Test Configuration für payments.mojo.frontend
 * 
 * Tests laufen gegen:
 * - payments.mojo.frontend: http://localhost:3001
 * 
 * Visuelle Regression Tests:
 * - Snapshots in: tests/e2e/__snapshots__
 * - Aktualisieren: npx playwright test --update-snapshots
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html'],
    ['list'],
  ],
  
  // Visuelle Regression Test Einstellungen
  snapshotDir: './tests/e2e/__snapshots__',
  snapshotPathTemplate: '{snapshotDir}/{testFilePath}/{arg}{ext}',
  
  // Erwartete Snapshot-Toleranz (5% Pixelabweichung erlaubt)
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.05,
      threshold: 0.2,
    },
    toMatchSnapshot: {
      maxDiffPixelRatio: 0.05,
    },
  },
  
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Longer timeouts for CI - increased due to API retries
    actionTimeout: process.env.CI ? 60000 : 15000,
    navigationTimeout: process.env.CI ? 90000 : 45000,
  },

  // Skip tests if services are not running
  globalSetup: undefined,

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Only run Firefox and WebKit locally, not in CI (too slow)
    ...(process.env.CI ? [] : [
      {
        name: 'firefox',
        use: { ...devices['Desktop Firefox'] },
      },
      {
        name: 'webkit',
        use: { ...devices['Desktop Safari'] },
      },
    ]),
  ],

  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3001',
    reuseExistingServer: true,
    timeout: 120 * 1000,
    env: {
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '',
      CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || '',
    },
  },
});

