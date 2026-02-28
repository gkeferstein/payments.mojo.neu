/**
 * Tests for Waitlist Lib Functions
 */

import {
  joinWaitlist,
  getWaitlistEntries,
  getWaitlistStats,
  removeWaitlistEntry,
  inviteWaitlistEntry,
  inviteWaitlistEntries,
  type WaitlistEntry,
  type WaitlistStats,
} from '../waitlist';
import { api } from '../api';

jest.mock('../api', () => ({
  api: {
    post: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Waitlist Lib', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('joinWaitlist', () => {
    it('should join waitlist with email', async () => {
      (api.post as jest.Mock).mockResolvedValue({ position: 1 });

      const result = await joinWaitlist('test@example.com');

      expect(api.post).toHaveBeenCalledWith('/waitlist', { email: 'test@example.com' });
      expect(result.position).toBe(1);
    });
  });

  describe('getWaitlistEntries', () => {
    it('should fetch waitlist entries', async () => {
      const mockEntries = {
        entries: [{ id: '1', email: 'test@example.com', position: 1, createdAt: '2024-01-01' }],
        total: 1,
        page: 1,
        limit: 20,
      };

      (api.get as jest.Mock).mockResolvedValue(mockEntries);

      const result = await getWaitlistEntries({ page: 1, limit: 20 });

      expect(api.get).toHaveBeenCalledWith('/waitlist', { params: { page: 1, limit: 20 } });
      expect(result.entries).toHaveLength(1);
    });
  });

  describe('getWaitlistStats', () => {
    it('should fetch waitlist stats', async () => {
      const mockStats: WaitlistStats = {
        total: 100,
        invited: 50,
        pending: 50,
        nextBatchSize: 10,
      };

      (api.get as jest.Mock).mockResolvedValue(mockStats);

      const result = await getWaitlistStats();

      expect(api.get).toHaveBeenCalledWith('/waitlist/stats');
      expect(result.total).toBe(100);
      expect(result.invited).toBe(50);
    });
  });

  describe('removeWaitlistEntry', () => {
    it('should remove waitlist entry', async () => {
      (api.delete as jest.Mock).mockResolvedValue(undefined);

      await removeWaitlistEntry('entry-1');

      expect(api.delete).toHaveBeenCalledWith('/waitlist/entry-1');
    });
  });

  describe('inviteWaitlistEntry', () => {
    it('should invite single entry', async () => {
      (api.post as jest.Mock).mockResolvedValue(undefined);

      await inviteWaitlistEntry('entry-1');

      expect(api.post).toHaveBeenCalledWith('/waitlist/entry-1/invite');
    });
  });

  describe('inviteWaitlistEntries', () => {
    it('should invite multiple entries', async () => {
      (api.post as jest.Mock).mockResolvedValue(undefined);

      await inviteWaitlistEntries(['entry-1', 'entry-2']);

      expect(api.post).toHaveBeenCalledWith('/waitlist/invite-batch', { ids: ['entry-1', 'entry-2'] });
    });
  });
});
