'use client';

/**
 * Cookie Banner - DSGVO-konform
 * 
 * Minimalistisch und nicht störend:
 * - Dezent am unteren Bildschirmrand
 * - Nur technisch notwendige Cookies (kein Marketing)
 * - Einfache Akzeptieren/Ablehnen-Optionen
 * - Speichert Consent in localStorage
 */

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Shield, Cookie } from 'lucide-react';

const CONSENT_KEY = 'mojo-cookie-consent';
const CONSENT_VERSION = '1.0'; // Bei Änderungen erhöhen

interface ConsentState {
  version: string;
  accepted: boolean;
  timestamp: string;
  necessary: boolean; // Immer true (erforderlich)
  functional: boolean; // UI-Präferenzen
}

export function CookieBanner() {
  const [showBanner, setShowBanner] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    // Nur im Browser
    if (typeof window === 'undefined') return;

    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored) {
      try {
        const consent: ConsentState = JSON.parse(stored);
        // Zeige Banner nur wenn Version veraltet oder kein Consent gegeben
        if (consent.version !== CONSENT_VERSION) {
          setShowBanner(true);
        }
      } catch {
        setShowBanner(true);
      }
    } else {
      // Kein Consent gespeichert - Banner zeigen
      // Kurze Verzögerung für bessere UX (nicht sofort beim Laden)
      const timer = setTimeout(() => setShowBanner(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const saveConsent = (accepted: boolean, functional: boolean = true) => {
    const consent: ConsentState = {
      version: CONSENT_VERSION,
      accepted,
      timestamp: new Date().toISOString(),
      necessary: true, // Immer aktiviert
      functional,
    };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setShowBanner(false);
  };

  const handleAcceptAll = () => {
    saveConsent(true, true);
  };

  const handleAcceptNecessary = () => {
    saveConsent(true, false);
  };

  const handleMinimize = () => {
    setIsMinimized(true);
  };

  const handleExpand = () => {
    setIsMinimized(false);
  };

  if (!showBanner) return null;

  // Minimierter Zustand - kleines Icon
  if (isMinimized) {
    return (
      <button
        onClick={handleExpand}
        className="fixed bottom-4 left-4 z-50 p-3 bg-white rounded-full shadow-lg border border-border hover:shadow-xl transition-shadow"
        aria-label="Cookie-Einstellungen öffnen"
      >
        <Cookie className="w-5 h-5 text-primary" />
      </button>
    );
  }

  return (
    <div 
      className="fixed bottom-0 left-0 right-0 z-50 p-4 sm:p-0"
      role="dialog"
      aria-label="Cookie-Einwilligung"
      aria-describedby="cookie-description"
    >
      <div className="sm:absolute sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md">
        <div className="bg-white rounded-xl shadow-2xl border border-border overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-border">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <span className="font-semibold text-sm text-foreground">Datenschutz</span>
            </div>
            <button
              onClick={handleMinimize}
              className="p-1 hover:bg-slate-200 rounded transition-colors"
              aria-label="Minimieren"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-3">
            <p id="cookie-description" className="text-sm text-muted-foreground leading-relaxed">
              Wir verwenden <strong>ausschließlich technisch notwendige Cookies</strong> für 
              die Funktionsfähigkeit unserer Plattform. Keine Marketing- oder Tracking-Cookies.
            </p>

            {/* Cookie-Kategorien */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 bg-emerald-50 rounded-lg border border-emerald-200">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                  <span className="font-medium text-emerald-700">Notwendig</span>
                </div>
                <span className="text-emerald-600">Immer aktiv</span>
              </div>
              <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-slate-400 rounded-full"></div>
                  <span className="font-medium text-slate-600">Funktional</span>
                </div>
                <span className="text-slate-500">UI-Präferenzen</span>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                onClick={handleAcceptAll}
                className="flex-1 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
              >
                Alle akzeptieren
              </button>
              <button
                onClick={handleAcceptNecessary}
                className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
              >
                Nur notwendige
              </button>
            </div>

            {/* Links */}
            <div className="flex items-center justify-center pt-1 text-xs">
              <Link href="/datenschutz" className="text-primary hover:underline">
                Mehr erfahren →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook um Consent-Status zu prüfen
 */
export function useCookieConsent() {
  const [consent, setConsent] = useState<ConsentState | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored) {
      try {
        setConsent(JSON.parse(stored));
      } catch {
        setConsent(null);
      }
    }
  }, []);

  return {
    hasConsent: consent?.accepted ?? false,
    functionalEnabled: consent?.functional ?? false,
    consent,
  };
}
