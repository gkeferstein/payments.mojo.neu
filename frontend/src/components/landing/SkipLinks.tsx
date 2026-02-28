'use client';

/**
 * Skip Links für Accessibility
 * Ermöglicht Tastatur-Nutzern, direkt zum Hauptinhalt zu springen
 */

export function SkipLinks() {
  return (
    <div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:z-[100] focus-within:top-4 focus-within:left-4">
      <a
        href="#main-content"
        className="bg-primary text-white px-6 py-3 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Zum Hauptinhalt springen
      </a>
      <a
        href="#navigation"
        className="bg-primary text-white px-6 py-3 rounded-lg font-medium ml-2 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Zur Navigation springen
      </a>
    </div>
  );
}
