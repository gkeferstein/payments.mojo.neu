/**
 * Auth Layout - For Sign-In/Sign-Up redirect pages
 * 
 * Sign-In/Sign-Up redirect to auth.mojo
 * 
 * Pages in this group:
 * - /sign-in → Redirects to auth.mojo/login
 * - /sign-up → Redirects to auth.mojo/signup
 */

import { ThemeProvider } from 'next-themes';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import '../globals.css';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      storageKey="mojo-theme"
    >
      <ErrorBoundary>
        {children}
      </ErrorBoundary>
    </ThemeProvider>
  );
}
