/**
 * Help Knowledge Service Tests
 * TODO: Service implementation pending
 */

// Service not yet implemented - skipping tests
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const helpKnowledgeService: any = null;

describe.skip('HelpKnowledgeService', () => {
  describe('searchHelpArticles', () => {
    it('should return context for Stripe questions', async () => {
      const context = await helpKnowledgeService.searchHelpArticles('Wie verbinde ich Stripe?');
      
      expect(context).toContain('Stripe');
      expect(context.length).toBeGreaterThan(0);
    });

    it('should return context for WooCommerce questions', async () => {
      const context = await helpKnowledgeService.searchHelpArticles('Wie verbinde ich WooCommerce?');
      
      expect(context).toContain('WooCommerce');
    });

    it('should return empty string for unrelated questions', async () => {
      const context = await helpKnowledgeService.searchHelpArticles('Was ist das Wetter heute?');
      
      expect(context).toBe('');
    });
  });
});

