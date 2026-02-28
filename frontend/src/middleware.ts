/**
 * Authentication Middleware for payments.mojo
 *
 * Verwendet Clerk direkt für AuthN (Login/Logout/Session).
 * Migration: 2026-01-XX - Von Token-basiertem System zu Clerk
 *
 * Security: Generates per-request CSP nonces to replace unsafe-inline/unsafe-eval.
 * The nonce is passed to the layout via x-nonce request header.
 */

import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Static routes get a special header for performance optimization
const STATIC_ROUTES = ['/landing', '/agb', '/datenschutz', '/impressum'];

// Public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  '/',
  '/landing',
  '/agb',
  '/datenschutz',
  '/impressum',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/signup',
  '/register',
  '/login',
  '/auth/callback',
  '/api/webhook(.*)',
  '/api/health',  // Health check endpoint for deployment pipelines
  '/api/version', // Version endpoint
  '/.well-known(.*)',
  // v5: All onboarding steps require auth (no pre-auth steps anymore)
  // WICHTIG: /team ist NICHT public - erfordert Auth!
]);

/**
 * Build Content-Security-Policy header with per-request nonce.
 * In production: nonce replaces unsafe-inline for scripts.
 * In development: unsafe-eval needed for Next.js HMR/Fast Refresh.
 */
function buildCSP(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development';

  // Script sources: nonce replaces unsafe-inline; unsafe-eval only in dev
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'", // Allows nonce'd scripts to load further scripts
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://js.stripe.com',
    'https://connect-js.stripe.com',
    'https://*.clerk.accounts.dev',
    'https://*.clerk.com',
  ].join(' ');

  // Style sources: unsafe-inline still needed for Tailwind/CSS-in-JS inline styles
  const styleSrc = "'self' 'unsafe-inline' https://fonts.googleapis.com";

  // Connect sources: API endpoints, Stripe, Clerk, etc.
  const connectSrc = [
    "'self'",
    ...(isDev ? ['http://localhost:3000', 'http://localhost:3001'] : []),
    'https://*.stripe.com',
    'https://api.stripe.com',
    'https://connect-js.stripe.com',
    'https://b.stripecdn.com',
    'https://r.stripe.com',
    'https://t.stripe.com',
    'https://errors.stripe.com',
    'https://files.stripe.com',
    'https://edge.stripe.com',
    'https://*.hcaptcha.com',
    'https://hcaptcha.com',
    'wss://*.stripe.com',
    'https://*.clerk.accounts.dev',
    'https://*.clerk.com',
    'https://clerk-telemetry.com',
  ].join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https: blob:",
    `connect-src ${connectSrc}`,
    "worker-src 'self' blob:",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://connect.stripe.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

/**
 * Create a NextResponse.next() with CSP headers and nonce.
 * Sets both the response CSP header and the x-nonce request header for layout.
 */
function createSecureResponse(request: NextRequest, nonce: string, csp: string): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

/**
 * Main middleware function
 */
export default clerkMiddleware(async (auth, request: NextRequest) => {
  const { userId } = await auth();
  const { pathname } = request.nextUrl;

  // Generate per-request nonce for CSP (base64-encoded UUID)
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCSP(nonce);

  // Root path: redirect based on auth status
  if (pathname === '/') {
    if (userId) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.redirect(new URL('/landing', request.url));
  }

  // Static routes: set special header for layout optimization
  if (STATIC_ROUTES.some(r => pathname === r || pathname.startsWith(r + '/'))) {
    const response = createSecureResponse(request, nonce, csp);
    response.headers.set('x-is-landing-page', 'true');
    response.headers.set('x-pathname', pathname);
    return response;
  }

  // Eingeloggt + auf Sign-In → Dashboard (OnboardingGuard prüft ob Onboarding nötig)
  if (userId && pathname.startsWith('/sign-in')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Eingeloggt + auf Sign-Up → Dashboard (OnboardingGuard prüft ob Onboarding nötig)
  if (userId && pathname.startsWith('/sign-up')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // v5: All onboarding routes require auth
  // Steps: willkommen, praxis, stripe, erste-zahlung
  if (pathname.startsWith('/onboarding')) {
    if (userId) {
      return createSecureResponse(request, nonce, csp);
    }
    // Nicht eingeloggt → Sign-In mit Redirect
    const signInUrl = new URL('/sign-in', request.url);
    signInUrl.searchParams.set('redirect_url', pathname);
    return NextResponse.redirect(signInUrl);
  }

  // WICHTIG: /login ist ein Alias für /sign-in (Redirect zur richtigen Route)
  if (pathname === '/login') {
    return NextResponse.redirect(new URL('/sign-in', request.url));
  }

  // Nicht eingeloggt + protected Route → Sign-In
  if (!userId && !isPublicRoute(request)) {
    const signInUrl = new URL('/sign-in', request.url);
    signInUrl.searchParams.set('redirect_url', pathname);
    return NextResponse.redirect(signInUrl);
  }

  // Protected Routes prüfen
  if (!isPublicRoute(request)) {
    await auth.protect();
  }

  // KISS: Für Dashboard-Routen explizit sicherstellen, dass Header NICHT gesetzt ist
  const response = createSecureResponse(request, nonce, csp);
  if (pathname.startsWith('/dashboard') || pathname === '/') {
    response.headers.delete('x-is-landing-page');
  }
  // KISS: Pathname für RootLayout verfügbar machen (auch für Dashboard-Routen)
  response.headers.set('x-pathname', pathname);
  return response;
});

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - _next/chunks (webpack chunks)
     * - favicon.ico (favicon file)
     * - site.webmanifest (web manifest file)
     * - public files (public directory)
     */
    '/((?!_next/static|_next/image|_next/chunks|favicon.ico|site.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)',
  ],
};
