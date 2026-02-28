import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { ClerkProvider } from '@clerk/nextjs';
import { ThemeProvider } from 'next-themes';
import './globals.css';
import { AppProvider } from '@/contexts/AppContext';
import { QueryProvider } from '@/providers/QueryProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/ui/toaster';
import { CookieBanner } from '@/components/CookieBanner';

export const metadata: Metadata = {
  title: {
    default: 'payments.mojo',
    template: '%s | payments.mojo',
  },
  description: 'Zahlungen und Abonnements verwalten',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#66dd99',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Read CSP nonce from middleware (generated per-request for script-src)
  const headersList = await headers();
  const nonce = headersList.get('x-nonce') || '';

  // KISS: Provider IMMER laden
  // Problem: Beim Redirect Header nicht zuverlässig → Provider immer laden für Stabilität
  // PERFORMANCE: Landing-Page-Optimierung aufgegeben für Stabilität (Provider-Init ist schnell genug)

  // Get Clerk publishable key - must be set during build via NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  // In CI/CD, this is set as a build arg in the Dockerfile
  const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  
  // ALWAYS render ClerkProvider - TenantContext and other components require it
  // If no key is set, throw an error during build to prevent invalid builds
  // In production, the key should always be set via environment variables
  if (!clerkPublishableKey || clerkPublishableKey === 'pk_test_0000000000000000000000000000000000000000000000000000000000000000') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY must be set for production builds');
    }
    // In development, use a placeholder (will fail at runtime but allows dev server to start)
    console.warn('⚠️ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY not set - Clerk will not work properly');
  }
  
  const key = clerkPublishableKey || 'pk_test_0000000000000000000000000000000000000000000000000000000000000000';
  
  return (
    <ClerkProvider
      publishableKey={key}
      signInFallbackRedirectUrl="/onboarding/willkommen"
      signUpFallbackRedirectUrl="/onboarding/willkommen"
      afterSignOutUrl="/landing"
      appearance={{
        elements: {
          rootBox: 'mx-auto',
          card: 'shadow-none',
        },
      }}
    >
      <html lang="de" suppressHydrationWarning>
        <body className="min-h-screen bg-background font-sans antialiased">
          <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem={false}
            storageKey="mojo-theme"
          >
            <ErrorBoundary>
              <QueryProvider>
                <AppProvider>
                  {children}
                  <Toaster />
                  <CookieBanner />
                </AppProvider>
              </QueryProvider>
            </ErrorBoundary>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
