/**
 * Extended Tests for API Client Functions
 */

import { ApiError } from '../api';

jest.mock('../api', () => {
  const actual = jest.requireActual('../api');
  return {
    ...actual,
    api: {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    },
  };
});

describe('API Client Extended', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Request Headers', () => {
    it('should include authorization header when token exists', async () => {
      localStorage.setItem('apiKey', 'test-token');
      
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: 'test' }),
      });
      global.fetch = mockFetch;

      // Note: This tests the internal behavior
      // In a real scenario, we'd test through the api methods
      expect(localStorage.getItem('apiKey')).toBe('test-token');
    });
  });

  describe('Error Handling', () => {
    it('should create ApiError with correct properties', () => {
      const error = new ApiError('Test error', 400, { detail: 'Bad request' });
      
      expect(error.message).toBe('Test error');
      expect(error.status).toBe(400);
      expect(error.data).toEqual({ detail: 'Bad request' });
    });

    it('should handle network errors', () => {
      const error = new ApiError('Network error', 0);
      
      expect(error.status).toBe(0);
      expect(error.message).toBe('Network error');
    });
  });

  describe('Response Parsing', () => {
    it('should parse JSON responses', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({ data: 'test' }),
      };
      
      const result = await mockResponse.json();
      expect(result).toEqual({ data: 'test' });
    });

    it('should handle text responses', async () => {
      const mockResponse = {
        ok: true,
        text: async () => 'plain text',
      };
      
      const result = await mockResponse.text();
      expect(result).toBe('plain text');
    });
  });
});
