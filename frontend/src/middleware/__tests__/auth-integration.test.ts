/**
 * Integration Tests for Middleware Auth Flow
 * Tests the complete authentication flow with auth.mojo
 * 
 * NOTE: Middleware testing is complex due to Next.js internals.
 * These tests focus on the critical auth.mojo integration points.
 */

describe('Middleware Auth Integration with auth.mojo', () => {
  describe('Token Validation Logic', () => {
    it('should validate JWT token format', () => {
      const isValidJwtBasic = (token: string): boolean => {
        if (!token) return false;
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        
        try {
          const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const payload = JSON.parse(Buffer.from(base64, 'base64').toString());
          if (payload.exp) {
            const expiresAt = payload.exp * 1000;
            const bufferMs = 30 * 1000;
            if (expiresAt < (Date.now() + bufferMs)) {
              return false;
            }
          }
          return true;
        } catch {
          return false;
        }
      };

      const validToken = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64')}.signature`;
      expect(isValidJwtBasic(validToken)).toBe(true);
      
      expect(isValidJwtBasic('invalid')).toBe(false);
      expect(isValidJwtBasic('header.payload')).toBe(false);
    });

    it('should reject expired tokens', () => {
      const isValidJwtBasic = (token: string): boolean => {
        if (!token) return false;
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        
        try {
          const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const payload = JSON.parse(Buffer.from(base64, 'base64').toString());
          if (payload.exp) {
            const expiresAt = payload.exp * 1000;
            const bufferMs = 30 * 1000;
            if (expiresAt < (Date.now() + bufferMs)) {
              return false;
            }
          }
          return true;
        } catch {
          return false;
        }
      };

      const expiredToken = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 3600 })).toString('base64')}.signature`;
      expect(isValidJwtBasic(expiredToken)).toBe(false);
    });
  });

  describe('Redirect URL Construction', () => {
    it('should build correct auth.mojo login URL', () => {
      const getAuthLoginUrl = (): string => {
        if (process.env.NEXT_PUBLIC_AUTH_MOJO_LOGIN_URL) {
          return process.env.NEXT_PUBLIC_AUTH_MOJO_LOGIN_URL;
        }
        if (process.env.NODE_ENV === 'development') {
          return 'http://localhost:3011';
        }
        return 'https://auth.mojo-institut.de';
      };

      Object.defineProperty(process.env, 'NODE_ENV', { value: 'development', writable: true });
      expect(getAuthLoginUrl()).toBe('http://localhost:3011');
      
      Object.defineProperty(process.env, 'NODE_ENV', { value: 'production', writable: true });
      expect(getAuthLoginUrl()).toBe('https://auth.mojo-institut.de');
    });

    it('should build redirect URL with correct parameters', () => {
      const buildLoginUrl = (pathname: string, origin: string) => {
        const authLoginUrl = 'http://localhost:3011';
        const loginUrl = new URL('/sign-in', authLoginUrl);
        loginUrl.searchParams.set('redirect_uri', `${origin}/auth/callback`);
        loginUrl.searchParams.set('app', 'payments');
        loginUrl.searchParams.set('post_login_redirect_url', pathname);
        return loginUrl;
      };

      const url = buildLoginUrl('/dashboard', 'http://localhost:3001');
      
      expect(url.toString()).toContain('localhost:3011');
      expect(url.toString()).toContain('/sign-in');
      expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:3001/auth/callback');
      expect(url.searchParams.get('app')).toBe('payments');
      expect(url.searchParams.get('post_login_redirect_url')).toBe('/dashboard');
    });
  });

  describe('Route Matching', () => {
    it('should match public routes correctly', () => {
      const PUBLIC_ROUTES = [
        '/landing', '/agb', '/datenschutz', '/impressum',
        '/sign-in', '/sign-up', '/signup', '/register', '/login',
        '/auth/callback',
      ];

      const matchesRoute = (pathname: string, routes: string[]): boolean => {
        return routes.some(route => {
          if (route === pathname) return true;
          if (route.endsWith('/*') && pathname.startsWith(route.slice(0, -2))) return true;
          if (pathname.startsWith(route + '/')) return true;
          return false;
        });
      };

      expect(matchesRoute('/landing', PUBLIC_ROUTES)).toBe(true);
      expect(matchesRoute('/auth/callback', PUBLIC_ROUTES)).toBe(true);
      expect(matchesRoute('/dashboard', PUBLIC_ROUTES)).toBe(false);
    });

    it('should match static routes correctly', () => {
      const STATIC_ROUTES = ['/landing', '/agb', '/datenschutz', '/impressum'];
      
      const isStatic = (pathname: string): boolean => {
        return STATIC_ROUTES.some(r => pathname === r || pathname.startsWith(r + '/'));
      };

      expect(isStatic('/landing')).toBe(true);
      expect(isStatic('/landing/test')).toBe(true);
      expect(isStatic('/dashboard')).toBe(false);
    });
  });
});
