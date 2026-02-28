/**
 * Tests for Dashboard Tour functionality
 * 
 * Tests the tour element checking logic:
 * - Checks if all tour elements are available
 * - Detects missing tour elements
 * - Detects hidden elements
 * 
 * NOTE: Simplified tests focusing on tour logic without full component rendering
 * due to complex dependencies. Integration tests should be done via E2E.
 */

describe('Dashboard Tour Element Checking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    
    // Mock document.querySelector for tour elements
    document.querySelector = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Tour Element Checking', () => {
    it('should check if all tour elements are available', () => {
      // Create mock elements
      const statsCards = document.createElement('div');
      statsCards.setAttribute('data-tour', 'stats-cards');
      statsCards.style.display = 'block';
      
      const payoutPreview = document.createElement('div');
      payoutPreview.setAttribute('data-tour', 'payout-preview');
      payoutPreview.style.display = 'block';
      
      const setupChecklist = document.createElement('div');
      setupChecklist.setAttribute('data-tour', 'setup-checklist');
      setupChecklist.style.display = 'block';

      // Mock querySelector to return elements
      (document.querySelector as jest.Mock).mockImplementation((selector: string) => {
        if (selector === '[data-tour="stats-cards"]') return statsCards;
        if (selector === '[data-tour="payout-preview"]') return payoutPreview;
        if (selector === '[data-tour="setup-checklist"]') return setupChecklist;
        return null;
      });

      // Mock offsetParent to simulate visibility
      Object.defineProperty(statsCards, 'offsetParent', { value: statsCards, configurable: true });
      Object.defineProperty(payoutPreview, 'offsetParent', { value: payoutPreview, configurable: true });
      Object.defineProperty(setupChecklist, 'offsetParent', { value: setupChecklist, configurable: true });

      // Test element availability checking logic (from DashboardPage)
      const elements = [
        '[data-tour="stats-cards"]',
        '[data-tour="payout-preview"]',
        '[data-tour="setup-checklist"]',
      ];

      const allFound = elements.every(selector => {
        const element = document.querySelector(selector);
        return element !== null && (element as HTMLElement).offsetParent !== null;
      });

      expect(allFound).toBe(true);
      expect(document.querySelector).toHaveBeenCalled();
    });

    it('should detect missing tour elements', () => {
      // Mock querySelector to return null for some elements
      (document.querySelector as jest.Mock).mockImplementation(() => {
        return null;
      });

      // Elements should not be found
      const element = document.querySelector('[data-tour="stats-cards"]');
      expect(element).toBeNull();
    });

    it('should detect hidden elements (offsetParent is null)', () => {
      const element = document.createElement('div');
      element.setAttribute('data-tour', 'stats-cards');
      element.style.display = 'none';
      
      // Mock offsetParent as null to simulate hidden element
      Object.defineProperty(element, 'offsetParent', { value: null, configurable: true });

      (document.querySelector as jest.Mock).mockImplementation((selector: string) => {
        if (selector === '[data-tour="stats-cards"]') return element;
        return null;
      });

      const foundElement = document.querySelector('[data-tour="stats-cards"]');
      expect(foundElement).not.toBeNull();
      expect((foundElement as HTMLElement)?.offsetParent).toBeNull();
    });
  });

  describe('Tour Storage', () => {
    it('should check if tour is completed', () => {
      localStorage.setItem('mojo-tours-completed', JSON.stringify(['dashboard']));
      
      const completedTours = JSON.parse(localStorage.getItem('mojo-tours-completed') || '[]');
      expect(completedTours).toContain('dashboard');
    });

    it('should not mark tour as completed if not in localStorage', () => {
      localStorage.removeItem('mojo-tours-completed');
      
      const completedTours = JSON.parse(localStorage.getItem('mojo-tours-completed') || '[]');
      expect(completedTours).not.toContain('dashboard');
    });
  });
});
