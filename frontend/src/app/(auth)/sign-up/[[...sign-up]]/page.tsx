'use client';

/**
 * Sign-Up Page - Redirects to custom signup
 * 
 * Redirects to our custom /signup page for embedded registration.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import { MojoBackground } from '@/components/branding/MojoBackground';

export default function SignUpPage() {
  const router = useRouter();
  
  useEffect(() => {
    // Redirect to custom signup page
    router.replace('/signup');
  }, [router]);
  
  // Show loading state while redirecting
  return (
    <MojoBackground noise orbs>
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="mb-8 animate-pulse">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#66dd99]">
              <CreditCard className="h-6 w-6 text-black" />
            </div>
            <span className="text-base font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
          </div>
        </div>
        
        <div className="text-center">
          <h1 className="text-xl font-semibold text-foreground mb-2">
            Weiterleitung...
          </h1>
        </div>
        
        {/* Loading spinner */}
        <div className="mt-8">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    </MojoBackground>
  );
}
