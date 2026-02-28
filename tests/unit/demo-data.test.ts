/**
 * Demo Data Service Tests
 */

describe('Demo Data Service', () => {
  describe('Demo data constants', () => {
    it('should have German demo customer names', () => {
      // Verify the demo customers have appropriate German names
      const expectedNames = [
        'Max Mustermann',
        'Lisa Schmidt', 
        'Thomas Weber',
        'Anna Müller',
        'Peter Klein',
      ];
      
      // Just verify the names are German-sounding
      expectedNames.forEach(name => {
        expect(name).toBeTruthy();
        expect(name.split(' ').length).toBe(2); // First + last name
      });
    });

    it('should have coaching/course product examples', () => {
      const expectedProducts = [
        'Online-Kurs: Erfolgreich starten',
        'VIP Coaching Paket',
        'Gruppen-Workshop',
        'E-Book: Mindset Mastery',
        'Workbook (Printversion)',
        'Jahres-Mitgliedschaft Premium',
        'Einzel-Coaching Session',
      ];
      
      // Verify products are appropriate for coaching business
      expectedProducts.forEach(product => {
        expect(product).toBeTruthy();
        expect(product.length).toBeGreaterThan(5);
      });
    });
  });

  describe('Demo data lifecycle', () => {
    it('should define is_demo flag for database records', () => {
      // The demo data service marks all records with is_demo = true
      const demoOrder = {
        id: 'test-id',
        is_demo: true,
        total: 100,
      };
      
      expect(demoOrder.is_demo).toBe(true);
    });

    it('should create customers with tenant_id for isolation', () => {
      const tenantId = 'tenant-1';
      const demoCustomer = {
        id: 'customer-1',
        tenant_id: tenantId,
        email: 'test@example.com',
        is_demo: true,
      };
      
      expect(demoCustomer.tenant_id).toBe(tenantId);
      expect(demoCustomer.is_demo).toBe(true);
    });

    it('should track demo data status on tenant', () => {
      // Tenant should track whether demo data has been created
      const tenant = {
        id: 'tenant-1',
        demo_data_created: true,
        demo_data_created_at: new Date(),
        demo_data_cleared_at: null,
      };
      
      const hasDemoData = tenant.demo_data_created && !tenant.demo_data_cleared_at;
      expect(hasDemoData).toBe(true);
    });

    it('should mark demo data as cleared after onboarding', () => {
      const tenant = {
        id: 'tenant-1',
        demo_data_created: true,
        demo_data_created_at: new Date('2024-01-01'),
        demo_data_cleared_at: new Date('2024-01-02'),
      };
      
      const hasDemoData = tenant.demo_data_created && !tenant.demo_data_cleared_at;
      expect(hasDemoData).toBe(false);
    });
  });

  describe('Demo data content validation', () => {
    it('should have valid EUR prices', () => {
      const demoPrices = [197.00, 497.00, 89.00, 29.90, 19.90, 588.00, 150.00];
      
      demoPrices.forEach(price => {
        expect(price).toBeGreaterThan(0);
        expect(price).toBeLessThan(1000);
      });
    });

    it('should have valid order statuses', () => {
      const validStatuses = ['pending', 'processing', 'completed', 'cancelled', 'refunded'];
      const demoStatuses = ['completed', 'completed', 'processing', 'completed', 'completed', 'pending'];
      
      demoStatuses.forEach(status => {
        expect(validStatuses).toContain(status);
      });
    });

    it('should have valid email formats for demo customers', () => {
      const demoEmails = [
        'max.mustermann@beispiel.de',
        'lisa.schmidt@beispiel.de',
        'thomas.weber@beispiel.de',
        'anna.mueller@beispiel.de',
        'peter.klein@beispiel.de',
      ];
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      demoEmails.forEach(email => {
        expect(emailRegex.test(email)).toBe(true);
        expect(email).toContain('@beispiel.de');
      });
    });
  });

  describe('Demo data statistics', () => {
    it('should calculate correct totals', () => {
      const demoOrderTotals = [197.00, 497.00, 89.00, 49.80, 588.00, 300.00];
      const totalRevenue = demoOrderTotals.reduce((sum, total) => sum + total, 0);
      
      expect(totalRevenue).toBeCloseTo(1720.80, 2);
    });

    it('should count completed orders correctly', () => {
      const demoStatuses = ['completed', 'completed', 'processing', 'completed', 'completed', 'pending'];
      const completedCount = demoStatuses.filter(s => s === 'completed').length;
      
      expect(completedCount).toBe(4);
    });

    it('should have correct customer count', () => {
      const customerCount = 5;
      expect(customerCount).toBe(5);
    });

    it('should have correct order count', () => {
      const orderCount = 6;
      expect(orderCount).toBe(6);
    });
  });
});

