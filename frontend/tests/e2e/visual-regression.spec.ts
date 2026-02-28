/**
 * Visuelle Regression Tests
 * 
 * Screenshot-basierte Tests für UI-Konsistenz.
 * Vergleicht aktuelle Screenshots mit Baseline-Screenshots.
 * 
 * Ausführung: npx playwright test visual-regression.spec.ts
 * Screenshots aktualisieren: npx playwright test visual-regression.spec.ts --update-snapshots
 */

import { test, expect, Page } from '@playwright/test';

// Standard Viewports für Tests
const VIEWPORTS = {
  desktop: { width: 1920, height: 1080 },
  laptop: { width: 1366, height: 768 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 667 },
};

// Mock API für konsistente Screenshots
async function setupMocksForVisualTest(page: Page) {
  // Auth Mock - immer gleiche Daten
  await page.route('**/api/v1/auth/me', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          user_id: 'user_visual_test',
          email: 'visual@test.com',
          name: 'Visual Test User',
          tenant_id: 'tenant_visual',
          is_platform_admin: false,
          tenants: [{ id: 'tenant_visual', name: 'Visual Test Praxis', slug: 'visual-test' }],
          active_tenant: { id: 'tenant_visual', name: 'Visual Test Praxis', slug: 'visual-test' },
        },
      }),
    });
  });

  // Stats Mock - konsistente Testdaten
  await page.route('**/api/v1/stats/**', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          summary: { total_revenue: 15000, total_count: 42, avg_amount: 357.14 },
          timeline: [
            { date: '2026-01-01', revenue: 500, count: 2 },
            { date: '2026-01-02', revenue: 750, count: 3 },
            { date: '2026-01-03', revenue: 600, count: 2 },
            { date: '2026-01-04', revenue: 900, count: 4 },
            { date: '2026-01-05', revenue: 800, count: 3 },
          ],
          by_channel: [
            { name: 'woocommerce', revenue: 10000, count: 28 },
            { name: 'terminal', revenue: 5000, count: 14 },
          ],
          by_status: [
            { status: 'completed', count: 40, revenue: 14500 },
            { status: 'pending', count: 2, revenue: 500 },
          ],
        },
      }),
    });
  });

  // Orders Mock
  await page.route('**/api/v1/orders*', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [
          { id: 'order_1', source: 'woocommerce', source_order_id: 'WC-1001', status: 'completed', grand_total: 250.00, currency: 'EUR', created_at: '2026-01-14T10:00:00Z' },
          { id: 'order_2', source: 'terminal', source_order_id: 'POS-2001', status: 'completed', grand_total: 85.00, currency: 'EUR', created_at: '2026-01-14T11:00:00Z' },
          { id: 'order_3', source: 'woocommerce', source_order_id: 'WC-1002', status: 'pending', grand_total: 150.00, currency: 'EUR', created_at: '2026-01-14T12:00:00Z' },
        ],
        meta: { total: 3, page: 1, limit: 20 },
      }),
    });
  });

  // Payments Mock
  await page.route('**/api/v1/payments*', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [
          { id: 'payment_1', order_id: 'order_1', amount: 250.00, currency: 'EUR', status: 'succeeded', provider: 'stripe', created_at: '2026-01-14T10:01:00Z' },
          { id: 'payment_2', order_id: 'order_2', amount: 85.00, currency: 'EUR', status: 'succeeded', provider: 'stripe', created_at: '2026-01-14T11:01:00Z' },
        ],
        meta: { total: 2, page: 1, limit: 20 },
      }),
    });
  });

// Warte auf stabile UI (keine Loading-States mehr)
}

async function waitForStableUI(page: Page) {
  // Warte auf DOM-Content geladen (nicht networkidle, da API-Calls fehlschlagen können)
  await page.waitForLoadState('domcontentloaded');
  
  // Warte auf React-Hydration und initiale Render
  await page.waitForTimeout(2000);
  
  // Warte bis keine Spinner mehr sichtbar sind (mit Timeout)
  try {
    const spinners = page.locator('[class*="animate-spin"], [class*="loading"]');
    await spinners.first().waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  } catch {
    // Ignore - Spinner könnten nicht vorhanden sein
  }
  
  // Zusätzliche Wartezeit für Animationen
  await page.waitForTimeout(500);
}

test.describe('Visuelle Regression Tests', () => {
  test.beforeEach(async ({ page }) => {
    await setupMocksForVisualTest(page);
  });

  test.describe('Landing Page', () => {
    test('Desktop Ansicht', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/landing');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('landing-desktop.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });

    test('Mobile Ansicht', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.mobile);
      await page.goto('/landing');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('landing-mobile.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Stats Page', () => {
    test('Desktop Ansicht - Vollständiges Dashboard', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/stats');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('stats-desktop.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });

    test('Tablet Ansicht', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.tablet);
      await page.goto('/stats');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('stats-tablet.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });

    test('Mobile Ansicht', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.mobile);
      await page.goto('/stats');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('stats-mobile.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Orders Page', () => {
    test('Desktop - Orders Liste', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/orders');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('orders-desktop.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });

    test('Mobile - Orders Liste', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.mobile);
      await page.goto('/orders');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('orders-mobile.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Payments Page', () => {
    test('Desktop - Payments Liste', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/payments');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('payments-desktop.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Komponenten', () => {
    test('Export Card - Stats Page', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/stats');
      await waitForStableUI(page);
      
      // Screenshot nur von Export-Card
      const exportCard = page.locator('[class*="mojo-glass-card"]').filter({ hasText: 'Steuerberater' }).first();
      if (await exportCard.count() > 0) {
        await expect(exportCard).toHaveScreenshot('export-card.png', {
          maxDiffPixelRatio: 0.05,
        });
      }
    });
  });

  test.describe('Dark Mode', () => {
    test('Stats Page - Dark Mode', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      
      // Dark Mode aktivieren via Cookie/LocalStorage
      await page.addInitScript(() => {
        localStorage.setItem('theme', 'dark');
        document.documentElement.classList.add('dark');
      });
      
      await page.goto('/stats');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('stats-dark-mode.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Error States', () => {
    test('404 Page', async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/non-existent-page-12345');
      await waitForStableUI(page);
      
      // Screenshot der Fehlerseite (falls vorhanden)
      await expect(page).toHaveScreenshot('404-page.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });

    test('Empty State - Keine Daten', async ({ page }) => {
      // Überschreibe mit leeren Daten
      await page.route('**/api/v1/stats/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              summary: { total_revenue: 0, total_count: 0, avg_amount: 0 },
              timeline: [],
              by_channel: [],
            },
          }),
        });
      });

      await page.setViewportSize(VIEWPORTS.desktop);
      await page.goto('/stats');
      await waitForStableUI(page);
      
      await expect(page).toHaveScreenshot('stats-empty-state.png', {
        fullPage: true,
        maxDiffPixelRatio: 0.05,
      });
    });
  });
});

// Konfiguration für visuelle Tests
test.describe.configure({
  mode: 'parallel',
  retries: 0, // Keine Retries für visuelle Tests
});
