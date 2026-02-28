/**
 * Waitlist API Functions
 */

import { api, getPlatformSettings } from './api';

// Cache für Waitlist-Status (Module-Level für Persistenz zwischen Renders)
let cachedWaitlistEnabled: boolean | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 Minuten

/**
 * Prüft ob die Waitlist aktiviert ist
 * Liest den Status aus Platform Settings
 */
export async function isWaitlistEnabled(): Promise<boolean> {
  const now = Date.now();
  
  // Cache-Check
  if (cachedWaitlistEnabled !== null && (now - cacheTimestamp) < CACHE_DURATION) {
    return cachedWaitlistEnabled;
  }

  try {
    const settings = await getPlatformSettings();
    const enabled = settings.features?.waitlistEnabled !== false; // Default: true
    cachedWaitlistEnabled = enabled;
    cacheTimestamp = now;
    return enabled;
  } catch (error) {
    console.error('Error checking waitlist status:', error);
    // Fallback: Wenn Fehler, annehmen dass Waitlist aktiviert ist
    return true;
  }
}

/**
 * Cache zurücksetzen (z.B. nach Admin-Änderung)
 */
export function clearWaitlistCache(): void {
  cachedWaitlistEnabled = null;
  cacheTimestamp = 0;
}

export interface WaitlistEntry {
  id: string;
  email: string;
  position: number;
  createdAt: string;
  invitedAt?: string;
  source?: string;
}

export interface JoinWaitlistResponse {
  position: number;
}

export interface WaitlistStats {
  total: number;
  invited: number;
  pending: number;
  nextBatchSize: number;
}

/**
 * Eintrag in die Warteliste
 */
export async function joinWaitlist(email: string): Promise<{ position: number }> {
  const response = await api.post<{ position: number }>('/waitlist', { email });
  return response;
}

/**
 * Alle Wartelisten-Einträge abrufen (nur für Platform Admins)
 */
export async function getWaitlistEntries(params?: {
  page?: number;
  limit?: number;
  invited?: boolean;
}): Promise<{
  entries: WaitlistEntry[];
  total: number;
  page: number;
  limit: number;
}> {
  return api.get('/waitlist', { params });
}

/**
 * Wartelisten-Statistiken abrufen (nur für Platform Admins)
 */
export async function getWaitlistStats(): Promise<WaitlistStats> {
  return api.get('/waitlist/stats');
}

/**
 * Eintrag aus Warteliste entfernen (nur für Platform Admins)
 */
export async function removeWaitlistEntry(id: string): Promise<void> {
  return api.delete(`/waitlist/${id}`);
}

/**
 * Eintrag als eingeladen markieren (nur für Platform Admins)
 */
export async function inviteWaitlistEntry(id: string): Promise<void> {
  return api.post(`/waitlist/${id}/invite`);
}

/**
 * Mehrere Einträge als eingeladen markieren (nur für Platform Admins)
 */
export async function inviteWaitlistEntries(ids: string[]): Promise<void> {
  return api.post('/waitlist/invite-batch', { ids });
}

