'use client';

/**
 * Payment Providers Settings Page
 * Payment provider configuration management
 */

import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';
import { Settings, CheckCircle2, ExternalLink, Loader2, AlertCircle, Smartphone, Sparkles, Info, AlertTriangle, XCircle, ShoppingCart } from 'lucide-react';
import { TourButton } from '@/components/ui/tour-button';
import { useRouter } from 'next/navigation';
import { StripeValuePropositionDialog } from '@/components/StripeValuePropositionDialog';
import { StripeRedirectOverlay } from '@/components/StripeRedirectOverlay';

interface Provider {
  id: string;
  name: string;
  provider: string; // provider type (stripe, btcpay, etc.)
  enabled: boolean; // Note: backend uses 'enabled', not 'is_active'
  description?: string;
  config?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface TenantInfo {
  id: string;
  name: string;
  stripe_connected_account_id?: string;
  status: 'pending' | 'onboarding' | 'active' | 'restricted';
}

// Status display config
const STATUS_CONFIG: Record<string, { label: string; description: string; color: string; bgColor: string; icon: 'warning' | 'info' | 'success' | 'error' }> = {
  pending: {
    label: 'Setup starten',
    description: 'Verbinde zuerst einen Bestellkanal (z.B. WooCommerce), um zu starten.',
    color: 'text-amber-600',
    bgColor: 'bg-amber-500/10 border-amber-500/20',
    icon: 'warning',
  },
  onboarding: {
    label: 'Fast geschafft',
    description: 'Dein Kanal ist verbunden! Verbinde jetzt Stripe, um Zahlungen zu empfangen.',
    color: 'text-blue-600',
    bgColor: 'bg-blue-500/10 border-blue-500/20',
    icon: 'info',
  },
  active: {
    label: 'Bereit',
    description: 'Dein Account ist vollständig eingerichtet. Du kannst Zahlungen empfangen!',
    color: 'text-green-600',
    bgColor: 'bg-green-500/10 border-green-500/20',
    icon: 'success',
  },
  restricted: {
    label: 'Eingeschränkt',
    description: 'Dein Account ist eingeschränkt. Bitte kontaktiere den Support.',
    color: 'text-red-600',
    bgColor: 'bg-red-500/10 border-red-500/20',
    icon: 'error',
  },
};

export default function PaymentProvidersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { activeTenant, isPlatformView } = useTenant();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [showValueDialog, setShowValueDialog] = useState(false);
  const [showRedirectOverlay, setShowRedirectOverlay] = useState(false);
  const [stripeRedirectUrl, setStripeRedirectUrl] = useState<string | null>(null);

  // Get status config for current tenant
  const statusConfig = tenantInfo?.status ? STATUS_CONFIG[tenantInfo.status] : null;

  // Render status icon
  const renderStatusIcon = (iconType: 'warning' | 'info' | 'success' | 'error') => {
    switch (iconType) {
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case 'info':
        return <Info className="h-5 w-5 text-blue-500" />;
      case 'success':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
    }
  };

  // Get tenant ID for specific tenant API calls
  const getBackendTenantId = useCallback(() => {
    if (!activeTenant || isPlatformView) return null;
    if (activeTenant.id && !activeTenant.id.startsWith('org_')) {
      return activeTenant.id;
    }
    return user?.tenant_id || null;
  }, [activeTenant, isPlatformView, user?.tenant_id]);

  // Fetch tenant info
  const fetchTenantInfo = useCallback(async () => {
    const tenantId = getBackendTenantId();
    if (!tenantId) {
      setTenantInfo(null);
      return;
    }
    try {
      const data = await api.get<TenantInfo>(`tenants/${tenantId}`);
      setTenantInfo(data);
    } catch (error) {
      console.error('Error fetching tenant info:', error);
      setTenantInfo(null);
    }
  }, [getBackendTenantId]);

  // Start Stripe onboarding - zeigt zuerst den Value Dialog
  const handleStartOnboarding = useCallback(() => {
    const tenantId = getBackendTenantId();
    if (!tenantId) return;
    setShowValueDialog(true);
  }, [getBackendTenantId]);

  // Führt das tatsächliche Onboarding durch (wird vom Dialog aufgerufen)
  const handleContinueToStripe = useCallback(async () => {
    const tenantId = getBackendTenantId();
    if (!tenantId) return;
    try {
      setOnboarding(true);
      const response = await api.post<{ onboarding_url: string }>(`tenants/${tenantId}/onboard`, {
        return_url: `${window.location.origin}/settings/payment-providers`,
        refresh_url: `${window.location.origin}/settings/payment-providers`,
      });
      
      if (response.onboarding_url) {
        // Speichere URL und zeige schönen Redirect-Overlay
        setStripeRedirectUrl(response.onboarding_url);
        setShowRedirectOverlay(true);
      }
    } catch (error) {
      console.error('Error starting onboarding:', error);
      alert('Fehler beim Starten des Stripe Onboardings');
      setOnboarding(false);
    }
  }, [getBackendTenantId]);

  // Callback für den Overlay - führt den eigentlichen Redirect durch
  const handleStripeRedirect = useCallback(() => {
    if (stripeRedirectUrl) {
      window.location.href = stripeRedirectUrl;
    }
  }, [stripeRedirectUrl]);

  useEffect(() => {
    const fetchProviders = async () => {
      try {
        setLoading(true);
        const data = await api.get<Provider[]>('providers');
        setProviders(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Error fetching providers:', error);
        setProviders([]);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchProviders();
      if (!isPlatformView) {
        fetchTenantInfo();
      }
    }
  }, [user, isPlatformView, fetchTenantInfo]);

  const getProviderDisplayName = (provider: string): string => {
    const names: Record<string, string> = {
      stripe: 'Stripe',
      btcpay: 'BTCPay Server',
      paypal: 'PayPal',
    };
    return names[provider] || provider;
  };

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold">Zahlungsanbieter</h1>
          <p className="text-muted-foreground">
            Konfiguriere deine Zahlungsanbieter
          </p>
        </div>
        {!isPlatformView && (
          <TourButton tourId="paymentProviders" />
        )}
      </div>

      {/* Onboarding Status Banner */}
      {!isPlatformView && !loading && statusConfig && tenantInfo?.status !== 'active' && (
        <Card className={`border ${statusConfig.bgColor}`}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              {renderStatusIcon(statusConfig.icon)}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className={`font-semibold ${statusConfig.color}`}>
                    {statusConfig.label}
                  </span>
                  <Badge variant="outline" className={statusConfig.color}>
                    {tenantInfo?.status === 'pending' ? 'Schritt 1/3' : 
                     tenantInfo?.status === 'onboarding' ? 'Schritt 2/3' : 
                     tenantInfo?.status === 'restricted' ? 'Aktion erforderlich' : ''}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {statusConfig.description}
                </p>
                {tenantInfo?.status === 'pending' && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-3"
                    onClick={() => router.push('/settings/channels')}
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Kanal verbinden
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Status Banner */}
      {!isPlatformView && !loading && tenantInfo?.status === 'active' && (
        <Card className="border bg-green-500/10 border-green-500/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <div>
                <span className="font-semibold text-green-600">Bereit für Zahlungen</span>
                <p className="text-sm text-muted-foreground">
                  Dein Account ist vollständig eingerichtet. Du kannst Zahlungen empfangen!
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stripe Connect Card */}
      {!isPlatformView && (
        <Card data-tour="payment-providers-stripe" className="mojo-glass-card">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#635bff] flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="currentColor">
                  <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"/>
                </svg>
              </div>
              <div>
                <CardTitle>Stripe Connect</CardTitle>
                <CardDescription>
                  Verbinde dein Stripe-Konto, um Zahlungen zu empfangen
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Lade Status...
              </div>
            ) : tenantInfo?.stripe_connected_account_id ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-medium">Verbunden</span>
                    <span className="text-sm text-muted-foreground">
                      ({tenantInfo.stripe_connected_account_id})
                    </span>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleStartOnboarding} disabled={onboarding}>
                    {onboarding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Settings className="h-4 w-4 mr-2" />
                        Konto verwalten
                      </>
                    )}
                  </Button>
                </div>
                
                {/* Tap-to-Pay Status */}
                <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shrink-0">
                      <Smartphone className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Tap-to-Pay bereit</span>
                        <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/30">
                          <Sparkles className="w-3 h-3 mr-1" />
                          Bald verfügbar
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Dein Stripe-Konto ist bereit für Kartenzahlungen per Handy. 
                        Die POS-App wird bald verfügbar sein.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <AlertCircle className="h-5 w-5" />
                  <span>Nicht verbunden</span>
                </div>
                <Button onClick={handleStartOnboarding} disabled={onboarding}>
                  {onboarding ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verbinde...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Stripe verbinden
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Providers Table */}
      {loading ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
            <p className="text-muted-foreground">Lade Provider...</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Konfigurierte Provider</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Erstellt</TableHead>
                  <TableHead>Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {providers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      Keine Payment Provider konfiguriert
                    </TableCell>
                  </TableRow>
                ) : (
                  providers.map((provider) => (
                    <TableRow key={provider.id}>
                      <TableCell className="font-medium">{provider.name}</TableCell>
                      <TableCell>
                        <Badge variant="default">{getProviderDisplayName(provider.provider)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={provider.enabled ? 'default' : 'secondary'}>
                          {provider.enabled ? 'Aktiv' : 'Inaktiv'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(provider.created_at).toLocaleDateString('de-DE')}
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm">
                          <Settings className="h-4 w-4 mr-2" />
                          Konfigurieren
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Stripe Value Proposition Dialog */}
      <StripeValuePropositionDialog
        open={showValueDialog}
        onOpenChange={setShowValueDialog}
        onContinue={handleContinueToStripe}
      />

      {/* Stripe Redirect Overlay */}
      <StripeRedirectOverlay
        isVisible={showRedirectOverlay}
        onRedirect={handleStripeRedirect}
      />
    </div>
  );
}
