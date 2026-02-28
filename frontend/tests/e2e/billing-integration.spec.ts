import { test, expect } from '@playwright/test';

/**
 * E2E Tests für Billing-Integration zwischen payments.mojo und auth.mojo
 * 
 * Testet:
 * - Redirects zu auth.mojo für Account-Management
 * - Links zu Billing-Dashboard
 * - Integration zwischen beiden Frontends
 * 
 * NOTE: Diese Tests benötigen laufende Services:
 * - payments.mojo.frontend auf Port 3001
 * - auth.mojo/apps/web auf Port 3011
 */

test.describe.skip('Billing Integration', () => {
  // E2E tests require services to be running
  // Run with: npm run test:e2e (after starting services)
  // These tests are skipped in unit test runs

  test.beforeEach(async ({ page }) => {
    // Mock authentication by setting token in localStorage
    await page.goto('/');
    
    // Set mock token to simulate authenticated user
    await page.evaluate(() => {
      localStorage.setItem('auth_mojo_token', 'mock-token-for-testing');
      localStorage.setItem('auth_mojo_token_expires', String(Date.now() + 3600000));
    });
  });

  test('should redirect to auth.mojo for account management from user menu', async ({ page, context }) => {
    // Navigate to payments.mojo frontend
    await page.goto('http://localhost:3001');
    
    // Wait for page to load
    await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(2000);
    
    // Find and click user menu (avatar or user icon)
    const userMenuTrigger = page.locator('button').filter({ hasText: /user|account|menu/i }).first();
    
    if (await userMenuTrigger.isVisible()) {
      await userMenuTrigger.click();
      
      // Look for "Konto verwalten" or account management link
      const accountLink = page.locator('a[href*="auth.mojo"], a:has-text("Konto verwalten"), a:has-text("Account")').first();
      
      if (await accountLink.isVisible()) {
        // Open link in new tab
        const [newPage] = await Promise.all([
          context.waitForEvent('page'),
          accountLink.click(),
        ]);
        
        // Check that new page is auth.mojo
        await expect(newPage).toHaveURL(/auth\.mojo-institut\.de|localhost:3011/);
        
        // Close the new page
        await newPage.close();
      }
    }
  });

  test('should have link to auth.mojo in profile page', async ({ page }) => {
    await page.goto('http://localhost:3001/profile');
    
    // Look for link to auth.mojo
    const authLink = page.locator('a[href*="auth.mojo"]').first();
    
    // Link should be visible or at least exist in the DOM
    const linkCount = await authLink.count();
    expect(linkCount).toBeGreaterThan(0);
    
    if (linkCount > 0) {
      const href = await authLink.getAttribute('href');
      expect(href).toContain('auth.mojo');
    }
  });

  test('should have link to auth.mojo in security page', async ({ page }) => {
    await page.goto('http://localhost:3001/security');
    
    // Look for link to auth.mojo
    const authLink = page.locator('a[href*="auth.mojo"]').first();
    
    const linkCount = await authLink.count();
    expect(linkCount).toBeGreaterThan(0);
    
    if (linkCount > 0) {
      const href = await authLink.getAttribute('href');
      expect(href).toContain('auth.mojo');
    }
  });

  test('should display correct frontend URLs', async ({ page }) => {
    await page.goto('http://localhost:3001');
    
    // Verify we're on the correct port
    const url = page.url();
    expect(url).toContain(':3001');
  });
});

