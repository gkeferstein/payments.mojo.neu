'use client';

/**
 * Setup Page - KISS: Tenant-Setup-Flow
 * 
 * Zeigt Setup-Screen für Organisationen die noch eingerichtet werden müssen.
 * Getrennt vom Layout!
 */

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { MojoBackground } from '@/components/branding/MojoBackground';
import { CreditCard } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTenant } from '@/contexts/AppContext';
import { useDemoStatus, tenantKeys } from '@/hooks/useTenantData';
import { api } from '@/lib/api';
import { Loader2, ArrowRight, Rocket, Zap, CheckCircle2 } from 'lucide-react';

export default function SetupPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeTenant } = useTenant();
  const { setupRequired, isLoading } = useDemoStatus();
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Kein Setup erforderlich → Redirect zu Dashboard (nur nach Loading)
  useEffect(() => {
    if (!isLoading && !setupRequired) {
      router.replace('/dashboard');
    }
  }, [isLoading, setupRequired, router]);

  // Loading oder kein Setup erforderlich → Nichts rendern
  if (isLoading || !setupRequired) {
    return null;
  }

  const handleSetupTenant = async () => {
    if (!activeTenant || activeTenant.type !== 'organization') {
      setError('Keine Organisation ausgewählt');
      return;
    }

    setIsSettingUp(true);
    setError(null);

    try {
      await api.get(`/tenants/${activeTenant.id}`);
      await queryClient.invalidateQueries({ queryKey: tenantKeys.status(activeTenant.id) });
      router.replace('/dashboard');
    } catch (err: unknown) {
      console.error('Failed to setup tenant:', err);
      setError('Fehler beim Einrichten deines Accounts. Bitte versuche es erneut.');
      setIsSettingUp(false);
    }
  };

  return (
    <MojoBackground noise orbs>
      <div className="min-h-screen flex flex-col">
        <header className="p-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
              <CreditCard className="h-5 w-5 text-black" />
            </div>
            <span className="text-sm font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-2xl">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-6">
                <Rocket className="w-4 h-4" />
                <span className="text-sm font-medium">Fast geschafft!</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold mb-4 mojo-text-gradient">
                Account einrichten
              </h1>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                Dein Business <strong className="text-foreground">{activeTenant?.name || 'Business'}</strong> ist bereit. 
                Jetzt nur noch schnell deinen Account aktivieren.
              </p>
            </div>

            <Card className="mojo-glass-card">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Zap className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Bereit zum Start</CardTitle>
                    <CardDescription>Mit einem Klick ist alles eingerichtet</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <span>Demo-Daten zum Ausprobieren</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <span>Übersichtliches Dashboard</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <span>Stripe-Anbindung für echte Zahlungen</span>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                    {error}
                  </div>
                )}

                <Button 
                  onClick={handleSetupTenant} 
                  className="w-full h-12 text-base font-medium" 
                  disabled={isSettingUp}
                >
                  {isSettingUp ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Wird eingerichtet...
                    </>
                  ) : (
                    <>
                      Account aktivieren
                      <ArrowRight className="w-5 h-5 ml-2" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
            <p className="text-center text-sm text-muted-foreground mt-8">
              Nach der Aktivierung wirst du zum Dashboard weitergeleitet.
            </p>
          </div>
        </main>
      </div>
    </MojoBackground>
  );
}
