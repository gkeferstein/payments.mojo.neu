'use client';

/**
 * Tenant Detail Page
 * Detailed view of a single tenant with Stripe Connect integration
 * (Platform-Admin only)
 */

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button, Badge, Input } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { ArrowLeft, ExternalLink, CheckCircle, XCircle, AlertCircle, Loader2, Banknote, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { StripeValuePropositionDialog } from '@/components/StripeValuePropositionDialog';
import { formatCurrency } from '@/lib/utils';

interface Tenant {
  id: string;
  name: string;
  stripe_connected_account_id?: string;
  platform_fee_percent: number;
  status: 'pending' | 'active' | 'restricted';
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface OnboardingStatus {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due?: string[];
  eventually_due?: string[];
}

interface BalanceAmount {
  amount: number;
  currency: string;
}

interface UpcomingPayout {
  id: string;
  amount: number;
  currency: string;
  arrival_date: string;
  status: string;
}

interface BalanceData {
  balance: {
    available: BalanceAmount[];
    pending: BalanceAmount[];
  };
  upcoming_payouts: UpcomingPayout[];
}

const tenantSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  platform_fee_percent: z.number().min(0).max(100),
});

type TenantForm = z.infer<typeof tenantSchema>;

export default function TenantDetailPage() {
  const params = useParams();
  const tenantId = params.id as string;
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [onboardingStatus, setOnboardingStatus] = useState<OnboardingStatus | null>(null);
  const [balanceData, setBalanceData] = useState<BalanceData | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showValueDialog, setShowValueDialog] = useState(false);
  const isNew = tenantId === 'new';

  // Redirect non-admins (Platform Admin only page)
  useEffect(() => {
    if (!authLoading && user && !user.is_platform_admin) {
      router.push('/dashboard');
    }
  }, [authLoading, user, router]);

  const form = useForm<TenantForm>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      name: '',
      platform_fee_percent: 3.9,
    },
  });

  const fetchTenant = useCallback(async () => {
    if (!tenantId || tenantId === 'new') return;
    try {
      setLoading(true);
      const data = await api.get<Tenant>(`tenants/${tenantId}`);
      setTenant(data);
      form.reset({
        name: data.name,
        platform_fee_percent: data.platform_fee_percent || 2.0,
      });
    } catch (error: unknown) {
      console.error('Error fetching tenant:', error);
      setError((error as Error).message || 'Failed to load tenant');
    } finally {
      setLoading(false);
    }
  }, [tenantId, form]);

  const fetchOnboardingStatus = useCallback(async () => {
    if (!tenantId || tenantId === 'new') return;
    try {
      const data = await api.get<OnboardingStatus>(`tenants/${tenantId}/status`);
      setOnboardingStatus(data);
    } catch (error: unknown) {
      console.error('Error fetching onboarding status:', error);
      // Status might not be available if not yet onboarded
    }
  }, [tenantId]);

  const fetchBalance = useCallback(async () => {
    if (!tenantId || tenantId === 'new') return;
    try {
      setBalanceLoading(true);
      const data = await api.get<BalanceData>(`tenants/${tenantId}/balance`);
      setBalanceData(data);
    } catch (error: unknown) {
      // NO_STRIPE_ACCOUNT is expected when Stripe is not yet connected - not an error
      const errorCode = (error as { data?: { error?: { code?: string } } })?.data?.error?.code;
      if (errorCode !== 'NO_STRIPE_ACCOUNT') {
        console.error('Error fetching balance:', error);
      }
      setBalanceData(null);
    } finally {
      setBalanceLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (!tenantId || tenantId.trim() === '') {
      setError('Tenant ID is required');
      setLoading(false);
      return;
    }

    if (tenantId && tenantId !== 'new') {
      fetchTenant();
      fetchOnboardingStatus();
      fetchBalance();
    } else {
      setLoading(false);
    }

    // Check for returnUrl and status query params (from accounts.mojo redirect)
    const urlParams = new URLSearchParams(window.location.search);
    const returnUrl = urlParams.get('returnUrl');
    const status = urlParams.get('status');
    
    if (returnUrl && status === 'success' && tenant?.status === 'active') {
      // Redirect back to accounts.mojo after successful onboarding
      setTimeout(() => {
        window.location.href = returnUrl;
      }, 2000); // Show success message for 2 seconds
    }
  }, [tenantId, tenant?.status, fetchTenant, fetchOnboardingStatus, fetchBalance]);

  const handleSave = async (data: TenantForm) => {
    try {
      setSaving(true);
      if (tenantId === 'new') {
        await api.post('tenants', data);
      } else {
        await api.put(`tenants/${tenantId}`, data);
      }
      router.push('/tenants');
    } catch (error: unknown) {
      console.error('Error saving tenant:', error);
      alert((error as Error).message || 'Failed to save tenant');
    } finally {
      setSaving(false);
    }
  };

  const handleStartOnboarding = () => {
    if (!tenantId || tenantId === 'new') return;
    // Zeige zuerst den Value Proposition Dialog
    setShowValueDialog(true);
  };

  const handleContinueToStripe = async () => {
    if (!tenantId || tenantId === 'new') return;
    try {
      setOnboarding(true);
      
      // Check for returnUrl query parameter (from accounts.mojo deep link)
      const urlParams = new URLSearchParams(window.location.search);
      const returnUrl = urlParams.get('returnUrl') || `${window.location.origin}/tenants/${tenantId}`;
      
      const response = await api.post<{ url: string }>(`tenants/${tenantId}/onboard`, {
        return_url: returnUrl,
        refresh_url: returnUrl,
      });
      
      if (response.url) {
        window.location.href = response.url;
      }
    } catch (error: unknown) {
      console.error('Error starting onboarding:', error);
      alert((error as Error).message || 'Failed to start onboarding');
    } finally {
      setOnboarding(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-500">Active</Badge>;
      case 'restricted':
        return <Badge variant="destructive">Restricted</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading tenant...</p>
        </CardContent>
      </Card>
    );
  }

  if (error && tenantId !== 'new') {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button onClick={() => router.push('/tenants')}>
            Back to Tenants
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.push('/tenants')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <h1 className="text-4xl font-bold">
          {tenantId === 'new' ? 'Create Tenant' : `Tenant: ${tenant?.name || ''}`}
        </h1>
        {tenant && getStatusBadge(tenant.status)}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Tenant Information */}
        <Card>
          <CardHeader>
            <CardTitle>Tenant Information</CardTitle>
            <CardDescription>Basic tenant details and platform fee configuration</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSave)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter tenant name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="platform_fee_percent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Platform Fee (%)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          step="0.01"
                          min="0"
                          max="100"
                          placeholder="3.90"
                          value={field.value}
                          onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormDescription>
                        Percentage fee deducted from each payment (3.9% + 0.50€ per transaction)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {tenant && (
                  <div className="pt-6 border-t space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground mb-1">Created</p>
                        <p>{format(new Date(tenant.created_at), 'dd.MM.yyyy HH:mm')}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground mb-1">Updated</p>
                        <p>{format(new Date(tenant.updated_at), 'dd.MM.yyyy HH:mm')}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.push('/tenants')}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      tenantId === 'new' ? 'Create' : 'Save'
                    )}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Stripe Connect Section - Only show for existing tenants */}
        {!isNew && tenant && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg className="h-6 w-6" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
                  <path fill="#635bff" d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.83 1.617-2.388 1.617-1.977 0-4.962-.858-7.13-2.045L3.27 22.14c1.873 1.023 5.242 1.998 8.767 1.998 2.64 0 4.828-.7 6.34-1.87 1.666-1.295 2.522-3.278 2.522-5.75 0-4.172-2.522-5.917-6.923-7.369z"/>
                </svg>
                Stripe Connect
              </CardTitle>
              <CardDescription>
                Connect this tenant to Stripe to accept payments
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Stripe Account Status */}
              {tenant.stripe_connected_account_id ? (
                <div className="space-y-4">
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">Stripe Account ID</p>
                    <p className="font-mono text-sm">{tenant.stripe_connected_account_id}</p>
                  </div>

                  {/* Onboarding Status */}
                  {onboardingStatus && (
                    <div className="space-y-3">
                      <h4 className="font-medium">Account Status</h4>
                      
                      <div className="flex items-center gap-2">
                        {onboardingStatus.charges_enabled ? (
                          <CheckCircle className="h-5 w-5 text-green-500" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-500" />
                        )}
                        <span>Charges {onboardingStatus.charges_enabled ? 'Enabled' : 'Disabled'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {onboardingStatus.payouts_enabled ? (
                          <CheckCircle className="h-5 w-5 text-green-500" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-500" />
                        )}
                        <span>Payouts {onboardingStatus.payouts_enabled ? 'Enabled' : 'Disabled'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {onboardingStatus.details_submitted ? (
                          <CheckCircle className="h-5 w-5 text-green-500" />
                        ) : (
                          <AlertCircle className="h-5 w-5 text-yellow-500" />
                        )}
                        <span>Details {onboardingStatus.details_submitted ? 'Submitted' : 'Pending'}</span>
                      </div>

                      {onboardingStatus.currently_due && onboardingStatus.currently_due.length > 0 && (
                        <Alert>
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>
                            <strong>Action Required:</strong> {onboardingStatus.currently_due.join(', ')}
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  )}

                  {/* Continue Onboarding Button - Show if onboarding not fully complete */}
                  {onboardingStatus && !(onboardingStatus.details_submitted && onboardingStatus.charges_enabled && onboardingStatus.payouts_enabled) && (
                    <Button 
                      onClick={handleStartOnboarding}
                      disabled={onboarding}
                      className="w-full"
                    >
                      {onboarding ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Redirecting to Stripe...
                        </>
                      ) : (
                        <>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          {onboardingStatus.details_submitted ? 'Complete Onboarding' : 'Continue Onboarding'}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      This tenant is not yet connected to Stripe. Start the onboarding process to enable payments.
                    </AlertDescription>
                  </Alert>

                  <Button 
                    onClick={handleStartOnboarding}
                    disabled={onboarding}
                    className="w-full"
                  >
                    {onboarding ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating Stripe Account...
                      </>
                    ) : (
                      <>
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Start Stripe Onboarding
                      </>
                    )}
                  </Button>

                  <p className="text-sm text-muted-foreground text-center">
                    The tenant will be redirected to Stripe to complete their account setup.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Payout Preview Card - Always show for existing tenants */}
        {!isNew && tenant && (
          <Card className="md:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Banknote className="h-5 w-5 text-green-600" />
                  <CardTitle>Auszahlungs-Vorschau</CardTitle>
                </div>
                {tenant.stripe_connected_account_id && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={fetchBalance}
                    disabled={balanceLoading}
                  >
                    <RefreshCw className={`h-4 w-4 ${balanceLoading ? 'animate-spin' : ''}`} />
                  </Button>
                )}
              </div>
              <CardDescription>
                Übersicht über verfügbare Beträge und geplante Stripe-Auszahlungen
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Show connect hint if no Stripe account */}
              {!tenant.stripe_connected_account_id ? (
                <div className="text-center py-8">
                  <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                    <AlertCircle className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <h3 className="font-medium mb-2">Stripe Connect erforderlich</h3>
                  <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                    Um Auszahlungs-Informationen zu sehen, muss dieser Tenant zunächst mit Stripe verbunden werden.
                  </p>
                  <Button onClick={handleStartOnboarding} disabled={onboarding}>
                    {onboarding ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Verbinde mit Stripe...
                      </>
                    ) : (
                      <>
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Stripe Connect starten
                      </>
                    )}
                  </Button>
                </div>
              ) : balanceLoading && !balanceData ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : balanceData ? (
                <div className="grid gap-4 md:grid-cols-3">
                  {/* Verfügbare Balance */}
                  <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <p className="text-sm font-medium text-green-700 dark:text-green-400">Verfügbar</p>
                    </div>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {balanceData.balance.available.length > 0
                        ? formatCurrency(balanceData.balance.available[0].amount, balanceData.balance.available[0].currency)
                        : formatCurrency(0)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Sofort auszahlbar</p>
                  </div>
                  
                  {/* Pending Balance */}
                  <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="h-4 w-4 text-yellow-600" />
                      <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">In Bearbeitung</p>
                    </div>
                    <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                      {balanceData.balance.pending.length > 0
                        ? formatCurrency(balanceData.balance.pending[0].amount, balanceData.balance.pending[0].currency)
                        : formatCurrency(0)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Wird demnächst verfügbar</p>
                  </div>

                  {/* Nächste Auszahlung */}
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 mb-2">
                      <Banknote className="h-4 w-4 text-blue-600" />
                      <p className="text-sm font-medium text-blue-700 dark:text-blue-400">Nächste Auszahlung</p>
                    </div>
                    {balanceData.upcoming_payouts.length > 0 ? (
                      <>
                        <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                          {formatCurrency(balanceData.upcoming_payouts[0].amount, balanceData.upcoming_payouts[0].currency)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Erwartet am {format(new Date(balanceData.upcoming_payouts[0].arrival_date), 'dd. MMMM yyyy', { locale: de })}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xl font-medium text-muted-foreground">—</p>
                        <p className="text-xs text-muted-foreground mt-1">Keine geplanten Auszahlungen</p>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  <p>Balance-Daten konnten nicht geladen werden.</p>
                  <Button variant="link" onClick={fetchBalance} className="mt-2">
                    Erneut versuchen
                  </Button>
                </div>
              )}

              {/* Upcoming Payouts List */}
              {balanceData && balanceData.upcoming_payouts.length > 1 && (
                <div className="mt-6 border-t pt-4">
                  <h4 className="font-medium mb-3">Weitere geplante Auszahlungen</h4>
                  <div className="space-y-2">
                    {balanceData.upcoming_payouts.slice(1).map((payout) => (
                      <div key={payout.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                        <div>
                          <p className="font-medium">
                            {formatCurrency(payout.amount, payout.currency)}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(payout.arrival_date), 'dd. MMMM yyyy', { locale: de })}
                          </p>
                        </div>
                        <Badge variant="secondary">{payout.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Stripe Value Proposition Dialog */}
      <StripeValuePropositionDialog
        open={showValueDialog}
        onOpenChange={setShowValueDialog}
        onContinue={handleContinueToStripe}
      />
    </div>
  );
}
