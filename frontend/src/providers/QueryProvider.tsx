'use client';

/**
 * React Query Provider
 * Wraps the app with TanStack Query for data fetching
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode, useState } from 'react';

export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Dynamic stale time based on query type
            staleTime: (query) => {
              const queryKey = query.queryKey[0] as string;
              // Static data (settings, configs) - cache longer
              if (queryKey === 'settings' || queryKey === 'config' || queryKey === 'tenant') {
                return 15 * 60 * 1000; // 15 minutes
              }
              // Dynamic data (orders, payments) - cache shorter
              if (queryKey === 'orders' || queryKey === 'payments') {
                return 10 * 1000; // 10 seconds
              }
              // Stats - medium cache
              if (queryKey === 'stats' || queryKey === 'dashboard') {
                return 60 * 1000; // 1 minute
              }
              // Default: 30 seconds
              return 30 * 1000;
            },
            // Cache time: 10 minutes (data stays in cache for 10min after last use)
            gcTime: 10 * 60 * 1000,
            // Retry: 2 times on failure
            retry: 2,
            // Refetch on window focus: only in development
            refetchOnWindowFocus: process.env.NODE_ENV === 'development',
            // Refetch on reconnect: true
            refetchOnReconnect: true,
          },
          mutations: {
            // Retry mutations once on failure
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
