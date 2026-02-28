/**
 * Legacy Login Page (Catch-All Route)
 * Redirects to auth.mojo Sign-In
 */

import { redirect } from 'next/navigation';

export default function LoginPage() {
  redirect('/sign-in');
}



