'use client';

/**
 * FooterSection - Landing page footer
 */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';

// MOJO Logo SVG
function MojoLogo({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="120" height="40" viewBox="0 0 180 60" fill="none">
      <path
        fill="#66dd99"
        d="M93.855 51.754c-12.258 1.739-24.398 1.196-36.371-2.242-3.059-.879-5.953-2.09-8.481-4.054-.867-.672-1.663-1.477-2.371-2.321-1.168-1.398-1.511-3.066-1.379-4.867.476-6.422 3.765-11.059 9.152-14.32 3.168-1.918 6.613-3.219 10.136-4.321.946-.293 1.782-.718 2.567-1.336 3.941-3.093 8.316-5.437 12.988-7.21 4.668-1.766 9.484-3 14.445-3.586 7.758-.918 15.496-.985 23.141.964 4.117 1.055 8.082 2.481 11.516 5.051 1.164.867 2.25 1.899 3.164 3.02 2.367 2.902 2.863 6.234 1.832 9.785-1.098 3.769-3.313 6.875-6.055 9.598-5.414 5.375-11.867 9.116-18.957 11.824-4.953 1.89-10.074 3.144-15.332 4.015zM60.305 24.352c-.558.242-1.125.473-1.679.727-2.586 1.175-5.184 2.339-7.454 4.089-1.535 1.188-2.824 2.575-3.543 4.418-.843 2.161-.665 4.207.835 6.004.703.844 1.551 1.594 2.446 2.235 2.718 1.941 5.843 3.004 9.031 3.843 7.289 1.918 14.707 2.864 22.265 2.622 4.176-.133 8.336-.43 12.481-.938 3.793-.461 7.531-1.246 11.238-2.195 4.106-1.047 8.071-2.446 11.86-4.328 3.882-1.93 7.484-4.301 10.406-7.543 1.215-1.348 2.344-2.801 3.312-4.332 1.461-2.297 1.473-4.676-.062-7.012-.844-1.281-1.875-2.363-3.086-3.285-3.445-2.621-7.32-4.387-11.461-5.52-7.586-2.078-15.32-2.429-23.109-1.574-5.59.613-10.999 1.996-16.234 4.078-.41.164-.828.32-1.23.5-.399.176-.785.371-1.176.559 2.969-.055 5.852-.492 8.902-.282-.277.829-.488 1.504-.726 2.168-.235.657-.703.969-1.418.981-.844.016-1.692.039-2.524.156-2.863.406-5.722.805-8.57 1.301-4.117.719-7.676 2.527-10.344 5.809-1.648 2.031-3.14 4.195-4.711 6.293-.132.179-.312.328-.472.492-.094-.063-.188-.129-.282-.192.743-3.566 3.43-6.023 5.301-9.074z"
      />
    </svg>
  );
}

export function FooterSection() {
  const router = useRouter();

  return (
    <footer className="relative z-10 py-16 px-4 sm:px-6 lg:px-8 bg-slate-900 text-white">
      <div className="container mx-auto max-w-6xl">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <MojoLogo className="mb-4" />
            <p className="text-sm text-slate-400 mb-4">
              Die einfachste Art, Zahlungen anzunehmen und den Überblick zu behalten.
            </p>
          </div>

          {/* Produkt */}
          <div>
            <h3 className="font-semibold mb-4 text-white">Produkt</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><a href="#so-funktioniert-es" className="hover:text-white transition-colors">Funktionen</a></li>
              <li>
                <button
                  onClick={() => router.push('/sign-up')}
                  className="hover:text-white transition-colors"
                >
                  Kostenlos testen
                </button>
              </li>
              <li><a href="#preise" className="hover:text-white transition-colors">Preise</a></li>
            </ul>
          </div>

          {/* Rechtliches */}
          <div>
            <h3 className="font-semibold mb-4 text-white">Rechtliches</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link href="/impressum" className="hover:text-white transition-colors">Impressum</Link></li>
              <li><Link href="/datenschutz" className="hover:text-white transition-colors">Datenschutz</Link></li>
              <li><Link href="/agb" className="hover:text-white transition-colors">AGB</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-semibold mb-4 text-white">Support</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><a href="mailto:support@mojo-institut.de" className="hover:text-white transition-colors">support@mojo-institut.de</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-800 text-center text-sm text-slate-500 space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-4 mb-4">
            <Link href="/datenschutz" className="hover:text-white transition-colors">Datenschutz</Link>
            <Link href="/agb" className="hover:text-white transition-colors">AGB</Link>
            <Link href="/impressum" className="hover:text-white transition-colors">Impressum</Link>
          </div>
          <div className="flex items-center justify-center gap-2">
            <span>made with</span>
            <Heart className="h-4 w-4 text-red-500 fill-red-500" />
            <span>by</span>
            <span className="font-semibold text-white">MOJO GmbH</span>
          </div>
          <p>© {new Date().getFullYear()} MOJO GmbH, Schloßstrasse 2, 53773 Hennef. Alle Rechte vorbehalten.</p>
        </div>
      </div>
    </footer>
  );
}
