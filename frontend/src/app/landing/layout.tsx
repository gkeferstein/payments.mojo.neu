/**
 * Landing Page Layout
 * 
 * Optimized layout WITHOUT Provider overhead for maximum performance.
 * Landing page doesn't need authentication, so we skip all auth-related providers.
 * 
 * This reduces initial bundle size and eliminates unnecessary API calls.
 */

import type { Metadata } from 'next';
import './landing.css'; // Optional: Landing-specific styles

export const metadata: Metadata = {
  title: 'payments.mojo - Zahlungen einfach verwalten',
  description: 'Zahlungen und Abonnements verwalten - ohne Buchhaltungsstress. Für Gesundheitsprofis, Unternehmer und Kreative.',
  keywords: ['Zahlungen', 'Buchhaltung', 'Gesundheitsprofi', 'Physiotherapeut', 'Heilpraktiker', 'Rechnungen', 'DATEV', 'GoBD', 'Stripe'],
  authors: [{ name: 'MOJO Institut' }],
  creator: 'MOJO Institut',
  publisher: 'MOJO Institut',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://payments.mojo-institut.de'),
  alternates: {
    canonical: '/landing',
  },
  openGraph: {
    title: 'payments.mojo - Zahlungen einfach verwalten',
    description: 'Zahlungen und Abonnements verwalten - ohne Buchhaltungsstress. Für Gesundheitsprofis, Unternehmer und Kreative.',
    url: '/landing',
    siteName: 'payments.mojo',
    locale: 'de_DE',
    type: 'website',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'payments.mojo - Zahlungen einfach verwalten',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'payments.mojo - Zahlungen einfach verwalten',
    description: 'Zahlungen und Abonnements verwalten - ohne Buchhaltungsstress. Für Gesundheitsprofis, Unternehmer und Kreative.',
    images: ['/og-image.jpg'],
    creator: '@mojoinstitut',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION,
  },
};

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // KISS: Kein <html> oder <body> hier - das macht nur das Root-Layout!
  // In Next.js App Router darf nur app/layout.tsx <html> und <body> haben.
  return (
    <>
      {/* NO AuthProvider, TenantProvider, OnboardingProvider */}
      {/* Landing page doesn't need authentication */}
      {children}
    </>
  );
}

