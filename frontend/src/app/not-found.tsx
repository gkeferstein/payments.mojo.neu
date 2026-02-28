'use client';

/**
 * 404 Not Found Page
 * Handles unknown routes
 * 
 * Force dynamic rendering to avoid Clerk publishableKey issues during build
 * This prevents Next.js from trying to prerender this page
 */
export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold mojo-text-gradient">404</h1>
        <p className="text-xl text-muted-foreground">
          Die Seite wurde nicht gefunden.
        </p>
        <Button asChild>
          <Link href="/dashboard">
            Zurück zum Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}

