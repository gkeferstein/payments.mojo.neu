/**
 * Legal Pages Layout
 * Shared layout for legal pages (Datenschutz, AGB, Impressum)
 */

import { Footer } from '@/components/layout/Footer';

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1">
        {children}
      </div>
      <Footer />
    </div>
  );
}

