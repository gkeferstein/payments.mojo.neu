/**
 * Steuerberater Landing Page Layout
 * 
 * Optimized layout WITHOUT Provider overhead for maximum performance.
 * Landing page doesn't need authentication, so we skip all auth-related providers.
 */

import type { Metadata } from 'next';
import { ThemeProvider } from 'next-themes';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export const metadata: Metadata = {
  title: 'Partner-Programm für Steuerberater | payments.mojo',
  description: 'Weniger Arbeit, Mehr Geld, Mehr Zeit. Empfehlen Sie payments.mojo an Ihre Mandanten und verdienen Sie 10-20% Revenue-Share – ohne zusätzliche Arbeit.',
};

export default function SteuerberaterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          storageKey="mojo-theme"
        >
          <ErrorBoundary>
            {/* NO AuthProvider, TenantProvider, OnboardingProvider */}
            {/* Landing page doesn't need authentication */}
            {children}
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}

