'use client';

/**
 * Step 1: Willkommen (Welcome)
 *
 * Warm personal greeting + single input: Practice name.
 * Creates Clerk organization on submit.
 * Reuses org creation pattern from the old business page.
 */

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { useTenant } from '@/contexts/TenantContext';
import { useOrganizationList, useAuth, useUser } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tenant } from '@/contexts/TenantContext';
import { ArrowRight, Loader2, AlertCircle, Sparkles, Shield } from 'lucide-react';

export default function WillkommenPage() {
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { state, setPraxisName, completeStep, goToNextStep, update, isLoading: onboardingLoading } = useOnboarding();
  const { tenants, switchToTenant } = useTenant();
  const { createOrganization, isLoaded: clerkLoaded } = useOrganizationList();

  const existingOrgs = tenants.filter((t: Tenant) => t.type === 'organization');
  const hasExistingOrg = existingOrgs.length > 0;

  const [praxisName, setPraxisNameLocal] = useState(state.praxisName || '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get first name from Clerk
  const firstName = user?.firstName || state.firstName || '';

  // Sync Clerk user data to onboarding state
  useEffect(() => {
    if (!user || onboardingLoading) return;
    update({
      firstName: user.firstName || null,
      lastName: user.lastName || null,
      email: user.primaryEmailAddress?.emailAddress || null,
    });
  }, [user, onboardingLoading, update]);

  // If user already has an org, auto-complete this step
  useEffect(() => {
    if (hasExistingOrg && !onboardingLoading) {
      const org = existingOrgs[0];
      setPraxisName(org.name);
      switchToTenant(org.id).then(() => {
        completeStep('willkommen');
        goToNextStep();
      });
    }
  }, [hasExistingOrg, onboardingLoading]);

  // Restore from context
  useEffect(() => {
    if (!onboardingLoading && state.praxisName && state.praxisName !== praxisName) {
      setPraxisNameLocal(state.praxisName);
    }
  }, [onboardingLoading, state.praxisName]);

  const handleNameChange = (value: string) => {
    setPraxisNameLocal(value);
    setPraxisName(value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!praxisName.trim() || praxisName.length < 2) {
      setError('Mindestens 2 Zeichen eingeben.');
      return;
    }

    if (!isSignedIn) {
      setError('Bitte melde dich zuerst an.');
      return;
    }

    if (!clerkLoaded || !createOrganization) {
      setError('Bitte warte, bis die Seite vollstaendig geladen ist.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const organization = await createOrganization({ name: praxisName.trim() });

      if (!organization) {
        setError('Praxis konnte nicht erstellt werden.');
        setIsLoading(false);
        return;
      }

      await switchToTenant(organization.id);
      setPraxisName(praxisName.trim());
      completeStep('willkommen');
      goToNextStep();
    } catch (err: unknown) {
      const error = err as { errors?: Array<{ message?: string }>; message?: string };
      if (error.errors?.[0]?.message) {
        setError(error.errors[0].message);
      } else {
        setError(`Fehler beim Erstellen: ${error.message || 'Unbekannter Fehler'}`);
      }
      setIsLoading(false);
    }
  };

  // Show loading while checking for existing orgs
  if (hasExistingOrg) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="mt-4 text-gray-600 dark:text-gray-400">Lade deine Praxis...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header with personal greeting */}
      <motion.div
        className="text-center space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
          <Sparkles className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          {firstName ? `Willkommen, ${firstName}!` : 'Willkommen!'}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 text-lg">
          Lass uns deine Praxis einrichten. Dauert nur 2 Minuten.
        </p>
      </motion.div>

      {/* Single input form */}
      <motion.form
        onSubmit={handleSubmit}
        className="space-y-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="space-y-2">
          <label htmlFor="praxis-name" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Wie heisst deine Praxis?
          </label>
          <Input
            id="praxis-name"
            placeholder="z.B. Physiotherapie Musterstadt"
            value={praxisName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { handleNameChange(e.target.value); setError(null); }}
            disabled={isLoading}
            className="h-14 text-lg"
            autoFocus
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={isLoading || !praxisName.trim()}
          className="w-full py-6 text-lg font-semibold"
        >
          {isLoading ? (
            <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Erstelle Praxis...</>
          ) : (
            <>Praxis einrichten <ArrowRight className="w-5 h-5 ml-2" /></>
          )}
        </Button>
      </motion.form>

      {/* Trust signal */}
      <motion.div
        className="flex items-center justify-center gap-2 text-sm text-gray-400 dark:text-gray-500"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
      >
        <Shield className="w-4 h-4" />
        <span>Deine Daten sind verschluesselt und DSGVO-konform gesichert.</span>
      </motion.div>
    </div>
  );
}
