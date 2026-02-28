'use client';

/**
 * Tour Hook - Simplified Version (ohne driver.js)
 * 
 * Behaltet die API aber ohne externe Abhängigkeit.
 * Tours werden als "completed" markiert ohne visuelle Highlights.
 */

import { useEffect, useCallback, useState } from 'react';

// ============================================================================
// Types
// ============================================================================

export interface TourStep {
  element: string;
  popover: {
    title: string;
    description: string;
    side?: 'top' | 'bottom' | 'left' | 'right';
    align?: 'start' | 'center' | 'end';
  };
}

export interface TourDefinition {
  id: string;
  name: string;
  steps: TourStep[];
  autoStart?: boolean;
}

// ============================================================================
// Storage
// ============================================================================

const TOURS_STORAGE_KEY = 'mojo-completed-tours';

function getCompletedTours(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(TOURS_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function markTourComplete(tourId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const completed = getCompletedTours();
    if (!completed.includes(tourId)) {
      completed.push(tourId);
      localStorage.setItem(TOURS_STORAGE_KEY, JSON.stringify(completed));
    }
  } catch {
    // Ignore storage errors
  }
}

function resetTours(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOURS_STORAGE_KEY);
}

// ============================================================================
// Tour Definitions (kept for reference but not used visually)
// ============================================================================

export const TOUR_DEFINITIONS: Record<string, TourDefinition> = {
  dashboard: {
    id: 'dashboard',
    name: 'Dashboard Tour',
    autoStart: false, // Disabled - no visual tour
    steps: [],
  },
  channels: {
    id: 'channels',
    name: 'Kanäle Tour',
    autoStart: false,
    steps: [],
  },
  paymentProviders: {
    id: 'payment-providers',
    name: 'Zahlungsanbieter Tour',
    autoStart: false,
    steps: [],
  },
  orders: {
    id: 'orders',
    name: 'Bestellungen Tour',
    autoStart: false,
    steps: [],
  },
  invoices: {
    id: 'invoices',
    name: 'Rechnungen Tour',
    autoStart: false,
    steps: [],
  },
};

// ============================================================================
// Main Hook (Stub - API-kompatibel aber ohne visuelle Tour)
// ============================================================================

export function useTour(tourId: string) {
  const [hasCompleted, setHasCompleted] = useState(false);
  
  useEffect(() => {
    setHasCompleted(getCompletedTours().includes(tourId));
  }, [tourId]);
  
  const startTour = useCallback(() => {
    // Keine visuelle Tour mehr - markiere direkt als completed
    markTourComplete(tourId);
    setHasCompleted(true);
  }, [tourId]);
  
  const stopTour = useCallback(() => {
    // No-op
  }, []);
  
  return {
    startTour,
    stopTour,
    isRunning: false,
    hasCompleted,
    resetTour: () => {
      const completed = getCompletedTours().filter(id => id !== tourId);
      localStorage.setItem(TOURS_STORAGE_KEY, JSON.stringify(completed));
      setHasCompleted(false);
    },
  };
}

// ============================================================================
// Utility Hook - Reset all tours
// ============================================================================

export function useResetAllTours() {
  return useCallback(() => {
    resetTours();
    window.location.reload();
  }, []);
}

// ============================================================================
// Tour Button Component Hook
// ============================================================================

export function useTourButton(tourId: string) {
  const { startTour, hasCompleted } = useTour(tourId);
  
  return {
    onClick: startTour,
    disabled: false,
    label: hasCompleted ? 'Tour nochmal' : 'Tour starten',
  };
}
