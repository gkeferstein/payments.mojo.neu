/**
 * /auth/callback - DEPRECATED
 * 
 * Diese Route wird nicht mehr benötigt, da wir nur noch Clerk verwenden.
 * Clerk übernimmt die Authentifizierung direkt.
 * 
 * Redirect zu Dashboard als Fallback.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  // Redirect zu Dashboard - Clerk hat bereits die Authentifizierung übernommen
  return NextResponse.redirect(new URL('/dashboard', request.url));
}

export async function POST(request: NextRequest) {
  // Redirect zu Dashboard - Clerk hat bereits die Authentifizierung übernommen
  return NextResponse.redirect(new URL('/dashboard', request.url));
}
