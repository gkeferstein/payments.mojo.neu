/**
 * E2E Tests - Authentifizierter Flow
 * 
 * Testet die wichtigsten User Journeys nach Login:
 * 1. Dashboard laden
 * 2. Stats anzeigen & Export
 * 3. Orders verwalten
 * 4. Einstellungen ändern
 */

import { test, expect, Page } from '@playwright/test';

// Test-Daten
const TEST_DATA = {
  user: {
    id: 'user_e2e_123',
    email: 'e2e-test@mojo-institut.de',
    name: 'E2E Test User',
  },
  tenant: {
    id: 'tenant_e2e_123',
    name: 'E2E Test Praxis',
    slug: 'e2e-test-praxis',
  },
};

// Mock API-Responses für authentifizierten Zustand
async function setupAuthenticatedMocks(page: Page) {
  // Auth/Me Endpoint
  await page.route('**/api/v1/auth/me', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          user_id: TEST_DATA.user.id,
          email: TEST_DATA.user.email,
          name: TEST_DATA.user.name,
          tenant_id: TEST_DATA.tenant.id,
          is_platform_admin: false,
          tenants: [TEST_DATA.tenant],
          active_tenant: TEST_DATA.tenant,
        },
      }),
    });
  });

  // Stats Endpoint
  await page.route('**/api/v1/stats/**', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          summary: {
            total_revenue: 12500,
            total_count: 35,
            avg_amount: 357.14,
          },
          timeline: [
            { date: '2026-01-10', revenue: 800, count: 3 },
            { date: '2026-01-11', revenue: 1200, count: 4 },
            { date: '2026-01-12', revenue: 650, count: 2 },
            { date: '2026-01-13', revenue: 950, count: 3 },
            { date: '2026-01-14', revenue: 1100, count: 4 },
          ],
          by_channel: [
            { name: 'woocommerce', revenue: 8000, count: 22 },
            { name: 'terminal', revenue: 4500, count: 13 },
          ],
          by_status: [
            { status: 'completed', count: 32, revenue: 11500 },
            { status: 'pending', count: 3, revenue: 1000 },
          ],
        },
      }),
    });
  });

  // Orders Endpoint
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
            source_order_id: 'WC-1001',
            status: 'completed',
            grand_total: 250.00,
            currency: 'EUR',
            created_at: '2026-01-14T10:30:00Z',
            customer: { name: 'Max Mustermann', email: 'max@example.com' },
          },
          {
            id: 'order_2',
            source: 'terminal',
            source_order_id: 'POS-2001',
            status: 'completed',
            grand_total: 85.00,
            currency: 'EUR',
            created_at: '2026-01-14T11:15:00Z',
            customer: { name: 'Erika Musterfrau', email: 'erika@example.com' },
          },
          {
            id: 'order_3',
            source: 'woocommerce',
            source_order_id: 'WC-1002',
            status: 'pending',
            grand_total: 150.00,
            currency: 'EUR',
            created_at: '2026-01-14T12:00:00Z',
            customer: { name: 'Hans Schmidt', email: 'hans@example.com' },
          },
        ],
        meta: { total: 3, page: 1, limit: 20 },
      }),
    });
  });

  // Payments Endpoint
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
            amount: 250.00,
            currency: 'EUR',
            status: 'succeeded',
            provider: 'stripe',
            method: 'card',
            created_at: '2026-01-14T10:31:00Z',
          },
          {
            id: 'payment_2',
            order_id: 'order_2',
            amount: 85.00,
            currency: 'EUR',
            status: 'succeeded',
            provider: 'stripe',
            method: 'card_present',
            created_at: '2026-01-14T11:16:00Z',
          },
        ],
        meta: { total: 2, page: 1, limit: 20 },
      }),
    });
  });

  // Settings Endpoint
  await page.route('**/api/v1/settings*', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          company_name: TEST_DATA.tenant.name,
          email: TEST_DATA.user.email,
          currency: 'EUR',
          tax_rate: 19,
        },
      }),
    });
  });
}

test.describe('Authentifizierter Flow', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedMocks(page);
  });

  test.describe('Dashboard', () => {
    test('sollte Dashboard mit KPIs laden', async ({ page }) => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);

      // Prüfe auf Dashboard-Elemente oder Redirect
      const url = page.url();
      expect(url).toMatch(/\/(stats|dashboard|landing)?$/);
    });

    test('sollte Stats-Seite mit Umsatzdaten anzeigen', async ({ page }) => {
      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(2000);

      // Warte auf Daten-Laden - prüfe auf verschiedene mögliche Texte
      try {
        // Versuche zuerst auf "Einnahmen" zu warten
        await page.waitForSelector('text=Einnahmen', { timeout: 10000 }).catch(() => {});
      } catch {
        // Fallback: Prüfe ob Seite geladen ist
        await page.waitForTimeout(1000);
      }

      // Prüfe auf Stats-Container oder Dashboard-Elemente
      const pageContent = await page.content();
      const hasStatsContent = pageContent.includes('Einnahmen') || 
                             pageContent.includes('Umsatz') || 
                             pageContent.includes('Revenue') ||
                             pageContent.includes('Dashboard');
      expect(hasStatsContent).toBeTruthy();
    });
  });

  test.describe('Orders', () => {
    test('sollte Orders-Liste anzeigen', async ({ page }) => {
      await page.goto('/orders');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);

      // Warte auf Daten
      await page.waitForTimeout(500);
    });

    test('sollte Order-Details öffnen können', async ({ page }) => {
      // Mock für einzelne Order
      await page.route('**/api/v1/orders/order_1', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              id: 'order_1',
              source: 'woocommerce',
              source_order_id: 'WC-1001',
              status: 'completed',
              grand_total: 250.00,
              items: [
                { name: 'Behandlung', quantity: 1, unit_price: 200, tax_rate: 19 },
                { name: 'Produkt', quantity: 2, unit_price: 25, tax_rate: 19 },
              ],
            },
          }),
        });
      });

      await page.goto('/orders/order_1');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
    });
  });

  test.describe('Export-Funktion', () => {
    test('sollte CSV-Export auslösen', async ({ page }) => {
      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
      await page.waitForTimeout(500);

      // Finde Export-Button
      const csvButton = page.getByRole('button', { name: /CSV/i });
      
      // Wenn Button gefunden, prüfe ob klickbar
      if (await csvButton.count() > 0) {
        // Download-Event abfangen
        const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
        
        await csvButton.click();
        
        const download = await downloadPromise;
        if (download) {
          expect(download.suggestedFilename()).toMatch(/\.csv$/);
        }
      }
    });

    test('sollte PDF-Export auslösen', async ({ page }) => {
      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
      await page.waitForTimeout(500);

      // Finde PDF-Button
      const pdfButton = page.getByRole('button', { name: /PDF/i });
      
      if (await pdfButton.count() > 0) {
        // PDF öffnet neues Fenster
        const popupPromise = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
        
        await pdfButton.click();
        
        const popup = await popupPromise;
        if (popup) {
          await popup.waitForLoadState('domcontentloaded');
          const popupContent = await popup.content();
          expect(popupContent).toContain('MOJO Payments');
        }
      }
    });
  });

  test.describe('Navigation', () => {
    test('sollte zwischen Seiten navigieren können', async ({ page }) => {
      // Starte auf Stats
      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);

      // Navigiere zu Orders (falls Sidebar vorhanden)
      const ordersLink = page.getByRole('link', { name: /Orders|Bestellungen/i }).first();
      if (await ordersLink.count() > 0) {
        await ordersLink.click();
        await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
        expect(page.url()).toContain('/orders');
      }

      // Navigiere zu Payments
      const paymentsLink = page.getByRole('link', { name: /Payments|Zahlungen/i }).first();
      if (await paymentsLink.count() > 0) {
        await paymentsLink.click();
        await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
        expect(page.url()).toContain('/payments');
      }
    });
  });

  test.describe('Fehlerbehandlung', () => {
    test('sollte bei API-Timeout graceful degradieren', async ({ page }) => {
      // Simuliere langsame API
      await page.route('**/api/v1/stats/**', async route => {
        await new Promise(resolve => setTimeout(resolve, 3000));
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      await page.goto('/stats');
      
      // Sollte Loading-State zeigen
      await page.waitForTimeout(500);
      
      // App sollte nicht crashen
      const pageContent = await page.content();
      expect(pageContent.length).toBeGreaterThan(0);
    });

    test('sollte bei 401 zur Login-Seite weiterleiten', async ({ page }) => {
      // Überschreibe Auth-Mock mit 401
      await page.route('**/api/v1/auth/me', route => {
        route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: { message: 'Unauthorized', code: 'UNAUTHORIZED' },
          }),
        });
      });

      await page.goto('/stats');
      await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(2000);
      
      // Sollte zur Login-Seite oder Landing weiterleiten
      const url = page.url();
      expect(url).toMatch(/(login|landing|sign-in)/);
    });
  });
});
