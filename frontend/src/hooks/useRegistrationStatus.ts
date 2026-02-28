/**
 * Registration Status - Hook & Utility
 * 
 * KISS: Alles in einer Datei, keine externe Abhängigkeit
 * Prüft ob neue Registrierungen erlaubt sind via Environment Variable
 */

import { useState, useEffect } from 'react';

// Cache für Registration Status (Module-Level für Persistenz zwischen Renders)
let cachedStatus: boolean | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION = 60 * 1000; // 1 Minute

/**
 * Prüft ob neue Registrierungen erlaubt sind
 * KISS: Synchron, kein API-Call, nutzt nur Environment Variable
 * 
 * Für Komponenten bevorzuge den Hook useRegistrationStatus()
 */
export async function checkRegistrationStatus(): Promise<boolean> {
  const now = Date.now();
  
  // Cache-Check
  if (cachedStatus !== null && (now - cacheTimestamp) < CACHE_DURATION) {
    return cachedStatus;
  }

  // Environment Variable Check
  const envStatus = process.env.NEXT_PUBLIC_REGISTRATION_OPEN === 'true';
  cachedStatus = envStatus;
  cacheTimestamp = now;
  
  return envStatus;
}

/**
 * Hook für Registration Status
 * 
 * @returns { isOpen: boolean, isLoading: boolean }
 */
export function useRegistrationStatus() {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // SSR-Safe: Nur im Browser ausführen
    if (typeof window === 'undefined') {
      setIsLoading(false);
      return;
    }

    // Cache-Check
    const now = Date.now();
    if (cachedStatus !== null && (now - cacheTimestamp) < CACHE_DURATION) {
      setIsOpen(cachedStatus);
      setIsLoading(false);
      return;
    }

    // Environment Variable Check (KISS: synchron, kein API-Call)
    const envStatus = process.env.NEXT_PUBLIC_REGISTRATION_OPEN === 'true';
    cachedStatus = envStatus;
    cacheTimestamp = now;
    
    setIsOpen(envStatus);
    setIsLoading(false);
  }, []);

  return { isOpen, isLoading };
}

/**
 * Cache zurücksetzen (z.B. nach Admin-Änderung)
 */
export function clearRegistrationCache(): void {
  cachedStatus = null;
  cacheTimestamp = 0;
}
