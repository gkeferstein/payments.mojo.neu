/**
 * Root Page
 * 
 * KISS: Diese Seite sollte niemals erreicht werden.
 * Die Middleware handled bereits den Root-Redirect:
 * - Mit Auth → /dashboard
 * - Ohne Auth → /landing
 * 
 * Falls die Middleware nicht greift (z.B. bei Edge-Cases),
 * redirecten wir hier zu /landing (sicherster Default).
 */

import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export default async function RootPage() {
  const { userId } = await auth();
  
  // KISS: Middleware sollte das bereits handlen, aber zur Sicherheit:
  if (userId) {
    redirect('/dashboard');
  }
  
  redirect('/landing');
}
