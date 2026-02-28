'use client';

/**
 * Custom Signup Page für payments.mojo
 * 
 * Eigenes Design, sendet an auth.mojo API.
 * Für komplett neue User ohne MOJO-Account.
 * 
 * FEATURE: Auto-Login nach erfolgreicher Registrierung
 */

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSignIn } from '@clerk/nextjs';
import { CreditCard } from 'lucide-react';
import { MojoBackground } from '@/components/branding/MojoBackground';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff, ArrowRight, Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { WaitlistModal } from '@/components/waitlist/WaitlistModal';
import { checkRegistrationStatus } from '@/hooks/useRegistrationStatus';
import { isWaitlistEnabled } from '@/lib/waitlist';

import { getAuthMojoUrl } from '@/lib/auth';

// auth.mojo URL (zentrale Funktion)
const AUTH_MOJO_URL = getAuthMojoUrl();

interface FormErrors {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  general?: string;
}

// Loading Fallback für Suspense
function SignupPageLoading() {
  return (
    <MojoBackground noise orbs>
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    </MojoBackground>
  );
}

// Main Export mit Suspense-Boundary (Next.js 15 Requirement für useSearchParams)
export default function SignupPage() {
  return (
    <Suspense fallback={<SignupPageLoading />}>
      <SignupPageContent />
    </Suspense>
  );
}

function SignupPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, isLoaded: signInLoaded } = useSignIn();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [success, setSuccess] = useState(false);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [, setRegistrationOpen] = useState<boolean | null>(null);
  const [waitlistEnabled, setWaitlistEnabled] = useState<boolean>(true); // Default: true
  const [loginProgress, setLoginProgress] = useState<string | null>(null);
  
  // Redirect URL aus Query-Parametern
  const redirectUrl = searchParams.get('redirect_url') || '/onboarding/willkommen';
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
  });

  // Prüfe Registrierungsstatus und Waitlist-Status beim Laden
  useEffect(() => {
    checkRegistrationStatus().then(setRegistrationOpen);
    isWaitlistEnabled().then(setWaitlistEnabled);
  }, []);

  // Lade Query-Parameter beim Mount (für Prefill)
  useEffect(() => {
    const emailParam = searchParams.get('email_address');
    const firstNameParam = searchParams.get('first_name');
    const lastNameParam = searchParams.get('last_name');
    
    if (emailParam || firstNameParam || lastNameParam) {
      setFormData(prev => ({
        ...prev,
        email: emailParam || prev.email,
        firstName: firstNameParam || prev.firstName,
        lastName: lastNameParam || prev.lastName,
      }));
    }
  }, [searchParams]);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};
    
    if (!formData.email) {
      newErrors.email = 'E-Mail ist erforderlich';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Ungültige E-Mail-Adresse';
    }
    
    if (!formData.password) {
      newErrors.password = 'Passwort ist erforderlich';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Passwort muss mindestens 8 Zeichen lang sein';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Auto-Login nach erfolgreicher Registrierung
  const attemptAutoLogin = async (email: string, password: string): Promise<boolean> => {
    if (!signIn || !signInLoaded) return false;
    
    try {
      setLoginProgress('Automatische Anmeldung...');
      
      const result = await signIn.create({
        identifier: email,
        password: password,
      });
      
      if (result.status === 'complete') {
        setLoginProgress('Weiterleitung zum Onboarding...');
        return true;
      }
      
      return false;
    } catch (error) {
      console.warn('Auto-login failed, falling back to manual login:', error);
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    // Prüfe ob Registrierung offen ist
    const isOpen = await checkRegistrationStatus();
    if (!isOpen) {
      // Nur Waitlist anzeigen, wenn sie aktiviert ist
      const waitlistActive = await isWaitlistEnabled();
      if (waitlistActive) {
        setShowWaitlist(true);
        return;
      } else {
        // Waitlist deaktiviert → Fehlermeldung
        setErrors({ general: 'Registrierung ist derzeit nicht möglich. Bitte versuche es später erneut.' });
        return;
      }
    }
    
    setIsLoading(true);
    setErrors({});
    setLoginProgress('Konto wird erstellt...');
    
    try {
      const response = await fetch(`${AUTH_MOJO_URL}/api/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName || undefined,
          lastName: formData.lastName || undefined,
          app: 'payments', // Direkt für payments registrieren
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        setErrors({ general: data.error || 'Ein Fehler ist aufgetreten' });
        setLoginProgress(null);
        return;
      }
      
      // Erfolg! Versuche automatischen Login
      setSuccess(true);
      
      // Auto-Login versuchen
      const autoLoginSuccess = await attemptAutoLogin(formData.email, formData.password);
      
      if (autoLoginSuccess) {
        // Direkt zur redirect_url (oder Onboarding) - nahtlos!
        router.push(redirectUrl);
      } else {
        // Fallback: Zur Login-Seite
        setLoginProgress('Weiterleitung zur Anmeldung...');
        setTimeout(() => {
          router.push('/sign-in');
        }, 1500);
      }
      
    } catch (error) {
      setErrors({ general: 'Verbindungsfehler. Bitte versuche es erneut.' });
      setLoginProgress(null);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <MojoBackground noise orbs>
        <div className="min-h-screen flex flex-col items-center justify-center p-6">
          <div className="w-full max-w-md text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/20 mb-6 relative">
              <CheckCircle2 className="w-10 h-10 text-primary" />
              {/* Sparkle animation */}
              <Sparkles className="w-5 h-5 text-primary absolute -top-1 -right-1 animate-pulse" />
            </div>
            <h1 className="text-2xl font-bold mb-2 text-white">Willkommen bei payments.mojo! 🎉</h1>
            <p className="text-white/60 mb-4">
              {loginProgress || 'Dein Konto wurde erstellt.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm text-white/40">Bitte warten...</span>
            </div>
          </div>
        </div>
      </MojoBackground>
    );
  }

  return (
    <MojoBackground noise orbs>
      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="p-6">
          <Link href="/landing">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
                <CreditCard className="h-5 w-5 text-black" />
              </div>
              <span className="text-sm font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
            </div>
          </Link>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md">
            {/* Title */}
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold mb-2">
                Starte mit payments.mojo
              </h1>
              <p className="text-muted-foreground">
                Einfache Zahlungsabwicklung für Gesundheitsprofis
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name Fields */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">Vorname</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="Max"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    disabled={isLoading}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Nachname</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Mustermann"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    disabled={isLoading}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <Label htmlFor="email">E-Mail-Adresse *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="max@praxis.de"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={isLoading}
                  className={`mt-1 ${errors.email ? 'border-destructive' : ''}`}
                />
                {errors.email && (
                  <p className="text-sm text-destructive mt-1">{errors.email}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <Label htmlFor="password">Passwort *</Label>
                <div className="relative mt-1">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Mindestens 8 Zeichen"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    disabled={isLoading}
                    className={errors.password ? 'border-destructive' : ''}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-destructive mt-1">{errors.password}</p>
                )}
              </div>

              {/* General Error */}
              {errors.general && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errors.general}
                </div>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full h-12 text-base font-medium"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Konto wird erstellt...
                  </>
                ) : (
                  <>
                    Konto erstellen
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </form>

            {/* Footer Links */}
            <div className="mt-6 text-center text-sm">
              <p className="text-muted-foreground">
                Schon ein MOJO Konto?{' '}
                <Link href="/register/confirm" className="text-primary hover:underline">
                  Hier registrieren
                </Link>
              </p>
              <p className="text-muted-foreground mt-2">
                Bereits bei payments.mojo?{' '}
                <Link href="/sign-in" className="text-primary hover:underline">
                  Einloggen
                </Link>
              </p>
            </div>

            {/* Legal */}
            <p className="mt-8 text-center text-xs text-muted-foreground">
              Mit der Registrierung akzeptierst du unsere{' '}
              <Link href="/agb" className="underline hover:text-foreground">AGB</Link>
              {' '}und{' '}
              <Link href="/datenschutz" className="underline hover:text-foreground">Datenschutzerklärung</Link>.
            </p>
          </div>
        </main>

        {/* Wartelisten-Modal */}
        {waitlistEnabled && (
          <WaitlistModal isOpen={showWaitlist} onClose={() => setShowWaitlist(false)} />
        )}
      </div>
    </MojoBackground>
  );
}

