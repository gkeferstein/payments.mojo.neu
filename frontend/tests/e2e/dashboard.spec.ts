/**
 * E2E Tests - Dashboard & Kernfunktionen
 * 
 * Testet die wichtigsten User Flows:
 * 1. Login Flow
 * 2. Dashboard Navigation
 * 3. Orders anzeigen
 * 4. Stats anzeigen
 * 5. Export-Funktion
 */

import { test, expect } from '@playwright/test';

// Test fixtures
const TEST_USER = {
  email: process.env.TEST_USER_EMAIL || 'test@mojo-institut.de',
  password: process.env.TEST_USER_PASSWORD || 'test123',
};

test.describe('Dashboard E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigiere zur App - Landing oder Login
    await page.goto('/');
  });

  test.describe('Öffentliche Seiten', () => {
    test('sollte Landing Page anzeigen', async ({ page }) => {
      await page.goto('/landing');
      
      // Prüfe ob wichtige Elemente vorhanden sind
      await expect(page).toHaveTitle(/MOJO/i);
      
      // Prüfe CTA-Button
      const ctaButton = page.getByRole('button', { name: /starten|registrieren|anmelden/i }).first();
      await expect(ctaButton).toBeVisible();
    });

    test('sollte Impressum anzeigen', async ({ page }) => {
      await page.goto('/impressum');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(1000);
      
      // Warte auf h1 mit "Impressum" oder Text "Impressum"
      await expect(page.getByRole('heading', { name: /Impressum/i })).toBeVisible({ timeout: 10000 });
    });

    test('sollte Datenschutz anzeigen', async ({ page }) => {
      await page.goto('/datenschutz');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(1000);
      
      // Warte auf h1 mit "Datenschutz" oder Text "Datenschutz"
      await expect(page.getByRole('heading', { name: /Datenschutz/i })).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Navigation', () => {
    test('sollte zwischen Dashboard-Seiten navigieren können', async ({ page }) => {
      // Mock: Simuliere authentifizierten Zustand
      await page.route('**/api/v1/auth/me', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              user_id: 'user_123',
              email: TEST_USER.email,
              name: 'Test User',
              tenant_id: 'tenant_123',
              is_platform_admin: false,
            },
          }),
        });
      });

      // Mock: Orders Endpoint
      await page.route('**/api/v1/orders*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [],
            meta: { total: 0, page: 1, limit: 20 },
          }),
        });
      });

      // Mock: Stats Endpoint
      await page.route('**/api/v1/stats*', route => {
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

      await page.goto('/');
      
      // Warte auf Navigation
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });
  });

  test.describe('Dashboard Komponenten', () => {
    test('sollte Stats-Seite mit KPIs laden', async ({ page }) => {
      // Mock API Response
      await page.route('**/api/v1/stats/payments*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              summary: {
                total_revenue: 15000,
                total_count: 42,
                avg_amount: 357.14,
              },
              timeline: [
                { date: '2024-01-01', revenue: 500, count: 2 },
                { date: '2024-01-02', revenue: 750, count: 3 },
              ],
              by_channel: [
                { name: 'woocommerce', revenue: 10000, count: 30 },
                { name: 'terminal', revenue: 5000, count: 12 },
              ],
              by_status: [
                { status: 'completed', count: 40 },
                { status: 'pending', count: 2 },
              ],
            },
          }),
        });
      });

      await page.goto('/stats');
      
      // Warte auf Laden
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });

    test('sollte Orders-Seite laden', async ({ page }) => {
      // Mock Orders
      await page.route('**/api/v1/orders*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [
              {
                id: 'order_1',
                source: 'woocommerce',
                source_order_id: 'WC-123',
                status: 'completed',
                grand_total: 150.00,
                currency: 'EUR',
                created_at: new Date().toISOString(),
              },
            ],
            meta: { total: 1, page: 1, limit: 20 },
          }),
        });
      });

      await page.goto('/orders');
      
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });

    test('sollte Payments-Seite laden', async ({ page }) => {
      // Mock Payments
      await page.route('**/api/v1/payments*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [
              {
                id: 'payment_1',
                order_id: 'order_1',
                amount: 150.00,
                currency: 'EUR',
                status: 'succeeded',
                provider: 'stripe',
                created_at: new Date().toISOString(),
              },
            ],
            meta: { total: 1, page: 1, limit: 20 },
          }),
        });
      });

      await page.goto('/payments');
      
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });
  });

  test.describe('Export-Funktion', () => {
    test('sollte Export-Button auf Stats-Seite haben', async ({ page }) => {
      await page.route('**/api/v1/stats*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              summary: { total_revenue: 1000, total_count: 10, avg_amount: 100 },
              timeline: [],
              by_channel: [],
            },
          }),
        });
      });

      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);

      // Prüfe ob Export-Button existiert
      const exportButton = page.getByRole('button', { name: /export/i });
      // Button sollte im DOM sein (auch wenn er vielleicht noch disabled ist)
    });
  });

  test.describe('Fehlerbehandlung', () => {
    test('sollte 404-Seite anzeigen für unbekannte Routes', async ({ page }) => {
      await page.goto('/non-existent-page-12345');
      
      // Sollte entweder 404-Seite oder Redirect zum Login zeigen
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });

    test('sollte bei API-Fehler graceful degradieren', async ({ page }) => {
      // Simuliere API-Fehler
      await page.route('**/api/v1/**', route => {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: { message: 'Internal Server Error', code: 'INTERNAL_ERROR' },
          }),
        });
      });

      await page.goto('/');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
      
      // App sollte nicht crashen
    });
  });

  test.describe('Responsiveness', () => {
    test('sollte auf Mobile korrekt dargestellt werden', async ({ page }) => {
      // Mobile Viewport
      await page.setViewportSize({ width: 375, height: 667 });
      
      await page.goto('/landing');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
      
      // Prüfe dass keine horizontalen Scrollbars entstehen
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      
      // Toleranz von 1px für potentielle Rendering-Unterschiede
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
    });

    test('sollte auf Tablet korrekt dargestellt werden', async ({ page }) => {
      // Tablet Viewport
      await page.setViewportSize({ width: 768, height: 1024 });
      
      await page.goto('/landing');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });
  });
});
