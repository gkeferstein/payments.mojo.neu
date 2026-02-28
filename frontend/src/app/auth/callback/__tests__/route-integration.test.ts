/**
 * Integration Tests for Auth Callback Route
 * 
 * NOTE: This route is deprecated - it now only redirects to dashboard.
 * Clerk handles authentication directly.
 */

import { POST, GET } from '../route';
import { NextRequest } from 'next/server';

// Mock NextResponse
const mockRedirect = jest.fn((url: URL) => ({
  url: url.toString(),
  headers: new Headers(),
  cookies: {
    set: jest.fn(),
  },
}));

jest.mock('next/server', () => ({
  NextResponse: {
    redirect: (url: URL) => mockRedirect(url),
  },
}));

describe('Auth Callback Route Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createMockRequest(url = 'http://localhost:3001/auth/callback'): NextRequest {
    return {
      url,
      nextUrl: {
        protocol: 'http:',
        origin: 'http://localhost:3001',
      },
    } as unknown as NextRequest;
  }

  describe('POST Handler', () => {
    it('should redirect to dashboard', async () => {
      const request = createMockRequest();
      const response = await POST(request);

      expect(response).toBeDefined();
      expect(mockRedirect).toHaveBeenCalled();
      const redirectUrl = mockRedirect.mock.calls[0][0];
      expect(redirectUrl.toString()).toContain('/dashboard');
    });
  });

  describe('GET Handler', () => {
    it('should redirect to dashboard', async () => {
      const request = createMockRequest();
      const response = await GET(request);

      expect(response).toBeDefined();
      expect(mockRedirect).toHaveBeenCalled();
      const redirectUrl = mockRedirect.mock.calls[0][0];
      expect(redirectUrl.toString()).toContain('/dashboard');
    });
  });
});
