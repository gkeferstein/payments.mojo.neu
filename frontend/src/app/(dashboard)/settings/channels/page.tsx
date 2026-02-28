'use client';

/**
 * Channels Page
 * Connect and manage order sources like WooCommerce, Shopify, POS, etc.
 * Uses the backend ChannelConfigService for persistence.
 */

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Card, CardContent, CardHeader, CardTitle, CardDescription,
  Button, Input, Label, Badge,
  
} from '@/components/ui';
import { api } from '@/lib/api';
import { useTenant } from '@/contexts/TenantContext';
import { 
  ShoppingCart, Store, CreditCard, Code, 
  Check, ArrowRight, ExternalLink, Loader2,
  ChevronRight, Settings, AlertCircle, CheckCircle2,
  RefreshCw, Pencil, X, Wifi, WifiOff, Download,
  Smartphone, Sparkles, HelpCircle, ChevronDown, ChevronUp,
  Copy, Eye, EyeOff, CircleDot, Circle, ArrowLeft, Info,
  MousePointerClick, KeyRound, Link2, Zap
} from 'lucide-react';
import { TourButton } from '@/components/ui/tour-button';

interface ChannelConfig {
  channel: string;
  enabled: boolean;
  use_payment_hub: boolean;
  shadow_mode: boolean;
  callback_enabled: boolean;
  api_key?: string;
  api_secret?: string;
  webhook_secret?: string;
  base_url?: string;
  callback_url?: string;
  webhook_url?: string;
  order_channel_config?: Record<string, unknown>;
  config?: {
    shadow_mode?: boolean;
    invoice_mode_enabled_at?: string;
    last_sync_time?: string;
  };
  last_test_at?: string;
  last_test_status?: string;
  last_test_message?: string;
}

interface ChannelOption {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  available: boolean;
  comingSoon?: boolean;
  color: string;
}

const CHANNEL_OPTIONS: ChannelOption[] = [
  {
    id: 'woocommerce',
    name: 'WooCommerce',
    description: 'Verbinde deinen WordPress/WooCommerce Shop und empfange Bestellungen automatisch.',
    icon: <ShoppingCart className="w-6 h-6" />,
    available: true,
    color: 'text-purple-500 bg-purple-500/10',
  },
  {
    id: 'shopify',
    name: 'Shopify',
    description: 'Synchronisiere Bestellungen von deinem Shopify Store.',
    icon: <Store className="w-6 h-6" />,
    available: false,
    comingSoon: true,
    color: 'text-green-500 bg-green-500/10',
  },
  {
    id: 'pos',
    name: 'Tap-to-Pay',
    description: 'Nimm Kartenzahlungen direkt mit deinem Handy an – per NFC, ohne Kartenleser.',
    icon: <Smartphone className="w-6 h-6" />,
    available: false,
    comingSoon: true,
    color: 'text-blue-500 bg-blue-500/10',
  },
  {
    id: 'api',
    name: 'Eigene API',
    description: 'Integriere dein eigenes System über unsere REST API.',
    icon: <Code className="w-6 h-6" />,
    available: false,
    comingSoon: true,
    color: 'text-amber-500 bg-amber-500/10',
  },
];

export default function ChannelsPage() {
  const router = useRouter();
  const { activeTenant, isPlatformView } = useTenant();
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [channels, setChannels] = useState<ChannelConfig[]>([]);
  
  // Edit mode
  const [editingChannel, setEditingChannel] = useState<string | null>(null);
  
  // WooCommerce config state
  const [wooConfig, setWooConfig] = useState({
    base_url: '',
    api_key: '',
    api_secret: '',
    shadow_mode: true, // Default: Shadow Mode (nur Orders synchronisieren)
    use_payment_hub: false, // Payment Mode: Zahlungsabwicklung übernehmen
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [syncResult, setSyncResult] = useState<{ imported: number; updated: number; errors: number } | null>(null);
  
  // Step-by-step wizard state
  const [setupStep, setSetupStep] = useState(1);
  const [showInstructions, setShowInstructions] = useState(true);
  
  // Post-setup state (automatic test & sync)
  const [postSetupPhase, setPostSetupPhase] = useState<'idle' | 'testing' | 'syncing' | 'complete' | 'error'>('idle');
  const [postSetupError, setPostSetupError] = useState<string | null>(null);
  const [postSetupResult, setPostSetupResult] = useState<{
    testSuccess: boolean;
    syncResult?: { imported: number; updated: number; errors: number };
  } | null>(null);
  
  // Load channel configs from backend (tenant-specific)
  const loadChannels = useCallback(async () => {
    if (!activeTenant?.id) {
      setIsLoading(false);
      return;
    }
    
    try {
      setIsLoading(true);
      const response = await api.get<ChannelConfig[]>(`tenants/${activeTenant.id}/channels`);
      setChannels(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error('[Channels] Failed to load channels:', error);
      setChannels([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTenant?.id]);
  
  useEffect(() => {
    if (activeTenant?.id) {
      loadChannels();
    }
  }, [activeTenant?.id, loadChannels]);
  
  // Get WooCommerce config from loaded channels
  const wooChannelConfig = channels.find(c => c.channel === 'woocommerce');
  const isWooConnected = wooChannelConfig?.base_url && wooChannelConfig?.api_key;
  const wooTestStatus = wooChannelConfig?.last_test_status;
  
  // Note: Onboarding step completion removed - handled via React Query now
  
  // Start editing WooCommerce
  const handleEditWooCommerce = useCallback(() => {
    setEditingChannel('woocommerce');
    const configData = wooChannelConfig?.config || {};
    setWooConfig({
      base_url: wooChannelConfig?.base_url || '',
      api_key: wooChannelConfig?.api_key || '',
      api_secret: '', // Don't show existing secret
      shadow_mode: configData.shadow_mode ?? true,
      use_payment_hub: wooChannelConfig?.use_payment_hub ?? false,
    });
    setSaveError(null);
    setSaveSuccess(false);
    // Reset to step 1 for new setup, show all for editing
    setSetupStep(1);
    setShowInstructions(!isWooConnected); // Show instructions by default for new users
  }, [wooChannelConfig, isWooConnected]);
  
  // Save WooCommerce config with automatic test & sync
  const handleSaveWooCommerce = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    if (!activeTenant?.id) {
      setSaveError('Keine Organisation ausgewählt');
      return;
    }
    
    if (!wooConfig.base_url.trim()) {
      setSaveError('Bitte gib die Shop-URL ein');
      return;
    }
    
    const isNewSetup = !isWooConnected;
    
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    setPostSetupPhase('idle');
    setPostSetupError(null);
    setPostSetupResult(null);
    
    try {
      // Prepare update payload - only include keys if they were actually entered (not masked "***")
      const payload: {
        enabled: boolean;
        base_url: string;
        shadow_mode: boolean;
        use_payment_hub?: boolean;
        api_key?: string;
        api_secret?: string;
      } = {
        enabled: true,
        base_url: wooConfig.base_url.trim(),
        shadow_mode: wooConfig.shadow_mode,
        use_payment_hub: wooConfig.use_payment_hub,
      };
      
      // Only send api_key if it was actually entered (not masked "***" and not empty)
      if (wooConfig.api_key && wooConfig.api_key.trim() !== '' && wooConfig.api_key.trim() !== '***') {
        payload.api_key = wooConfig.api_key.trim();
      }
      
      // Only send api_secret if it was actually entered (not empty)
      if (wooConfig.api_secret && wooConfig.api_secret.trim() !== '') {
        payload.api_secret = wooConfig.api_secret.trim();
      }
      
      // Save to tenant-specific channel config
      await api.put(`tenants/${activeTenant.id}/channels/woocommerce`, payload);
      
      setSaveSuccess(true);
      setIsSaving(false);
      
      // For new setups: Go to step 4 (post-setup with automatic test & sync)
      if (isNewSetup) {
        setSetupStep(4); // New step for post-setup flow
        
        // Phase 1: Test connection
        setPostSetupPhase('testing');
        try {
          const testResponse = await api.post<{ success: boolean; message?: string }>(
            `tenants/${activeTenant.id}/channels/woocommerce/test`
          );
          
          if (!testResponse.success) {
            setPostSetupPhase('error');
            setPostSetupError(testResponse.message || 'Verbindungstest fehlgeschlagen');
            setPostSetupResult({ testSuccess: false });
            await loadChannels();
            return;
          }
          
          // Phase 2: Sync orders
          setPostSetupPhase('syncing');
          try {
            const syncResponse = await api.post<{ 
              imported: number; 
              updated: number; 
              errors: number 
            }>(`tenants/${activeTenant.id}/channels/woocommerce/sync`);
            
            setPostSetupResult({
              testSuccess: true,
              syncResult: syncResponse,
            });
            setPostSetupPhase('complete');
          } catch (syncErr) {
            console.error('Sync failed:', syncErr);
            // Test was successful but sync failed
            setPostSetupResult({ testSuccess: true });
            setPostSetupPhase('complete'); // Still complete, just no sync results
          }
          
        } catch (testErr) {
          console.error('Test failed:', testErr);
          setPostSetupPhase('error');
          setPostSetupError((testErr as Error).message || 'Verbindungstest fehlgeschlagen');
          setPostSetupResult({ testSuccess: false });
        }
        
        await loadChannels();
        
      } else {
        // For edits: just reload and close
        await loadChannels();
        
        setTimeout(() => {
          setEditingChannel(null);
          setSaveSuccess(false);
          setSetupStep(1);
        }, 1500);
      }
      
    } catch (err: unknown) {
      console.error('Failed to save WooCommerce config:', err);
      setSaveError((err as Error).message || 'Fehler beim Speichern. Bitte versuche es erneut.');
      setIsSaving(false);
    }
  }, [wooConfig, activeTenant?.id, loadChannels, isWooConnected]);
  
  // Mode helpers
  const wooShadowMode = wooChannelConfig?.config?.shadow_mode ?? true;
  const invoiceModeEnabledAt = wooChannelConfig?.config?.invoice_mode_enabled_at;
  const lastSyncTime = wooChannelConfig?.config?.last_sync_time;
  
  // Test WooCommerce connection
  const handleTestConnection = useCallback(async () => {
    if (!activeTenant?.id) return;
    
    setIsTesting(true);
    setSaveError(null);
    
    try {
      const response = await api.post<{ success: boolean; message?: string }>(
        `tenants/${activeTenant.id}/channels/woocommerce/test`
      );
      
      await loadChannels(); // Reload to get updated test status
      
      if (!response.success) {
        setSaveError(response.message || 'Verbindungstest fehlgeschlagen');
      }
    } catch (err: unknown) {
      console.error('Failed to test connection:', err);
      setSaveError((err as Error).message || 'Verbindungstest fehlgeschlagen');
      await loadChannels();
    } finally {
      setIsTesting(false);
    }
  }, [activeTenant?.id, loadChannels]);

  // Sync WooCommerce orders
  const handleSyncOrders = useCallback(async () => {
    if (!activeTenant?.id) return;
    
    setIsSyncing(true);
    setSaveError(null);
    setSyncResult(null);
    
    try {
      const response = await api.post<{ 
        imported: number; 
        updated: number; 
        errors: number 
      }>(`tenants/${activeTenant.id}/channels/woocommerce/sync`);
      
      setSyncResult(response);
      await loadChannels(); // Reload to get updated test status
      
      if (response.errors > 0) {
        setSaveError(`${response.errors} Fehler beim Sync`);
      }
    } catch (err: unknown) {
      console.error('Failed to sync orders:', err);
      setSaveError((err as Error).message || 'Synchronisation fehlgeschlagen');
    } finally {
      setIsSyncing(false);
    }
  }, [activeTenant?.id, loadChannels]);
  
  // Cancel editing
  const handleCancelEdit = useCallback(() => {
    setEditingChannel(null);
    setSaveError(null);
    setSaveSuccess(false);
  }, []);
  
  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col space-y-6">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">Deine Zahlungswege</h1>
          <p className="text-muted-foreground">Wird geladen...</p>
        </div>
        <Card className="mojo-glass-card">
          <CardContent className="p-8 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // WooCommerce edit/setup form - Step-by-Step Wizard
  if (editingChannel === 'woocommerce') {
    
    // URL cleanup helper
    const cleanUrl = (url: string) => {
      let cleaned = url.trim();
      // Remove trailing slashes
      cleaned = cleaned.replace(/\/+$/, '');
      // Add https:// if no protocol
      if (cleaned && !cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
        cleaned = 'https://' + cleaned;
      }
      return cleaned;
    };
    
    const handleUrlBlur = () => {
      if (wooConfig.base_url) {
        setWooConfig(prev => ({ ...prev, base_url: cleanUrl(prev.base_url) }));
      }
    };
    
    const canProceedStep1 = wooConfig.base_url.trim().length > 0;
    const canProceedStep2 = wooConfig.api_key.trim().length > 0 && wooConfig.api_secret.trim().length > 0;
    
    // Step indicator component
    const StepIndicator = ({ step, current, label }: { step: number; current: number; label: string }) => (
      <div className={`flex items-center gap-2 ${step <= current ? 'text-foreground' : 'text-muted-foreground'}`}>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
          step < current 
            ? 'bg-green-500 text-white' 
            : step === current 
              ? 'bg-primary text-primary-foreground ring-4 ring-primary/20' 
              : 'bg-muted text-muted-foreground'
        }`}>
          {step < current ? <Check className="w-4 h-4" /> : step}
        </div>
        <span className={`text-sm hidden sm:block ${step === current ? 'font-medium' : ''}`}>{label}</span>
      </div>
    );
    
    return (
      <div className="flex flex-col space-y-6 max-w-2xl">
        {/* Header - hide during post-setup */}
        {setupStep < 4 && (
          <div className="flex flex-col space-y-2">
            <button 
              onClick={() => {
                handleCancelEdit();
                setSetupStep(1);
              }}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
            >
              <ArrowLeft className="w-4 h-4" />
              Zurück zur Übersicht
            </button>
            <h1 className="text-4xl font-bold mojo-text-gradient">
              {isWooConnected ? 'WooCommerce bearbeiten' : 'WooCommerce verbinden'}
            </h1>
            <p className="text-muted-foreground">
              {isWooConnected 
                ? 'Ändere deine Verbindungseinstellungen.'
                : 'In nur 3 einfachen Schritten ist dein Shop verbunden.'
              }
            </p>
          </div>
        )}
        
        {/* Progress Steps - nur bei Neueinrichtung, nicht bei Schritt 4 */}
        {!isWooConnected && setupStep < 4 && (
          <div className="flex items-center justify-between px-4">
            <StepIndicator step={1} current={setupStep} label="Shop-Adresse" />
            <div className={`flex-1 h-0.5 mx-2 ${setupStep > 1 ? 'bg-green-500' : 'bg-muted'}`} />
            <StepIndicator step={2} current={setupStep} label="Zugangsdaten" />
            <div className={`flex-1 h-0.5 mx-2 ${setupStep > 2 ? 'bg-green-500' : 'bg-muted'}`} />
            <StepIndicator step={3} current={setupStep} label="Verbinden" />
          </div>
        )}
        
        {/* STEP 1: Shop URL */}
        {(setupStep === 1 || isWooConnected) && (
          <Card className="mojo-glass-card">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <Link2 className="w-6 h-6 text-purple-500" />
                </div>
                <div>
                  <CardTitle>
                    {isWooConnected ? 'Shop-Einstellungen' : 'Schritt 1: Deine Shop-Adresse'}
                  </CardTitle>
                  <CardDescription>
                    Die Webadresse deines WooCommerce-Shops
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="site-url" className="text-base">Wie lautet die Adresse deines Shops?</Label>
                <p className="text-sm text-muted-foreground">
                  Das ist die URL, mit der du normalerweise deinen Shop aufrufst.
                </p>
                <Input
                  id="site-url"
                  type="url"
                  placeholder="mein-shop.de"
                  value={wooConfig.base_url}
                  onChange={(e) => setWooConfig(prev => ({ ...prev, base_url: e.target.value }))}
                  onBlur={handleUrlBlur}
                  disabled={isSaving}
                  className="text-lg h-12"
                />
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  Beispiel: mein-shop.de oder shop.meine-website.de
                </p>
              </div>
              
              {!isWooConnected && (
                <div className="flex justify-end pt-2">
                  <Button 
                    onClick={() => {
                      setWooConfig(prev => ({ ...prev, base_url: cleanUrl(prev.base_url) }));
                      setSetupStep(2);
                    }}
                    disabled={!canProceedStep1}
                  >
                    Weiter
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
        
        {/* STEP 2: API Credentials */}
        {(setupStep === 2 || isWooConnected) && (
          <Card className="mojo-glass-card">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
                  <KeyRound className="w-6 h-6 text-amber-500" />
                </div>
                <div className="flex-1">
                  <CardTitle>
                    {isWooConnected ? 'Zugangsdaten' : 'Schritt 2: Zugangsdaten aus WooCommerce'}
                  </CardTitle>
                  <CardDescription>
                    Damit payments.mojo mit deinem Shop kommunizieren kann
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              
              {/* Expandable Instructions */}
              <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowInstructions(!showInstructions)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-blue-500/10 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <HelpCircle className="w-5 h-5 text-blue-500" />
                    <span className="font-medium">Wo finde ich diese Daten?</span>
                    <Badge variant="secondary" className="text-xs">Anleitung</Badge>
                  </div>
                  {showInstructions ? (
                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  )}
                </button>
                
                {showInstructions && (
                  <div className="px-4 pb-4 space-y-4 border-t border-blue-500/20 pt-4">
                    <p className="text-sm text-muted-foreground">
                      Folge diesen Schritten in deinem WordPress/WooCommerce:
                    </p>
                    
                    <div className="space-y-3">
                      <div className="flex gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">1</div>
                        <div>
                          <p className="font-medium">Öffne dein WordPress Dashboard</p>
                          <p className="text-sm text-muted-foreground">Gehe zu <code className="px-1.5 py-0.5 bg-muted rounded text-xs">{wooConfig.base_url || 'dein-shop.de'}/wp-admin</code></p>
                        </div>
                      </div>
                      
                      <div className="flex gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">2</div>
                        <div>
                          <p className="font-medium">Navigiere zu den WooCommerce-Einstellungen</p>
                          <p className="text-sm text-muted-foreground">
                            Klicke links auf <strong>WooCommerce</strong> → <strong>Einstellungen</strong>
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">3</div>
                        <div>
                          <p className="font-medium">Öffne den Reiter &quot;Erweitert&quot;</p>
                          <p className="text-sm text-muted-foreground">
                            Oben auf der Seite findest du mehrere Reiter. Klicke auf <strong>Erweitert</strong>, dann auf <strong>REST-API</strong>
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">4</div>
                        <div>
                          <p className="font-medium">Erstelle einen neuen Schlüssel</p>
                          <p className="text-sm text-muted-foreground">
                            Klicke auf <strong>&quot;Schlüssel hinzufügen&quot;</strong> oder <strong>&quot;Add key&quot;</strong>
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shrink-0">5</div>
                        <div>
                          <p className="font-medium">Fülle das Formular aus</p>
                          <div className="text-sm text-muted-foreground space-y-1 mt-1">
                            <p>• <strong>Beschreibung:</strong> payments.mojo</p>
                            <p>• <strong>Benutzer:</strong> Wähle deinen Admin-Account</p>
                            <p>• <strong>Berechtigung:</strong> <strong className="text-amber-500">Lesen/Schreiben</strong> (wichtig!)</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex gap-3 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center text-sm font-bold shrink-0">6</div>
                        <div>
                          <p className="font-medium text-green-600">Kopiere die Schlüssel</p>
                          <p className="text-sm text-muted-foreground">
                            Nach dem Speichern siehst du zwei lange Codes. Kopiere beide und füge sie unten ein.
                          </p>
                          <p className="text-xs text-amber-600 mt-1 font-medium">
                            ⚠️ Der geheime Schlüssel wird nur einmal angezeigt!
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => window.open(`${cleanUrl(wooConfig.base_url)}/wp-admin/admin.php?page=wc-settings&tab=advanced&section=keys`, '_blank')}
                      disabled={!wooConfig.base_url}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Direkt zu WooCommerce REST-API öffnen
                    </Button>
                  </div>
                )}
              </div>
              
              {/* API Key Input */}
              <div className="space-y-2">
                <Label htmlFor="consumer-key" className="text-base">
                  Erster Schlüssel
                  <span className="text-muted-foreground font-normal text-sm ml-2">(beginnt mit ck_)</span>
                </Label>
                <Input
                  id="consumer-key"
                  type="text"
                  placeholder="ck_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={wooConfig.api_key}
                  onChange={(e) => setWooConfig(prev => ({ ...prev, api_key: e.target.value.trim() }))}
                  disabled={isSaving}
                  className="font-mono text-sm"
                />
              </div>
              
              {/* API Secret Input */}
              <div className="space-y-2">
                <Label htmlFor="consumer-secret" className="text-base">
                  Zweiter Schlüssel (geheim)
                  <span className="text-muted-foreground font-normal text-sm ml-2">(beginnt mit cs_)</span>
                  {isWooConnected && <span className="text-muted-foreground text-xs ml-2">– leer lassen um beizubehalten</span>}
                </Label>
                <Input
                  id="consumer-secret"
                  type="password"
                  placeholder="cs_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={wooConfig.api_secret}
                  onChange={(e) => setWooConfig(prev => ({ ...prev, api_secret: e.target.value.trim() }))}
                  disabled={isSaving}
                  className="font-mono text-sm"
                />
              </div>
              
              {/* Validation hints */}
              {wooConfig.api_key && !wooConfig.api_key.startsWith('ck_') && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Der erste Schlüssel sollte mit &quot;ck_&quot; beginnen
                </div>
              )}
              
              {wooConfig.api_secret && !wooConfig.api_secret.startsWith('cs_') && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Der zweite Schlüssel sollte mit &quot;cs_&quot; beginnen
                </div>
              )}
              
              {!isWooConnected && (
                <div className="flex justify-between pt-2">
                  <Button 
                    variant="outline"
                    onClick={() => setSetupStep(1)}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Zurück
                  </Button>
                  <Button 
                    onClick={() => setSetupStep(3)}
                    disabled={!canProceedStep2 && !isWooConnected}
                  >
                    Weiter
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
        
        {/* STEP 3: Sync Mode Selection */}
        {(setupStep === 3 || isWooConnected) && (
          <Card className="mojo-glass-card">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <CardTitle>
                    {isWooConnected ? 'Synchronisations-Modus' : 'Schritt 3: Was soll payments.mojo tun?'}
                  </CardTitle>
                  <CardDescription>
                    Wähle wie deine Bestellungen verarbeitet werden sollen
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <label className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  wooConfig.shadow_mode && !wooConfig.use_payment_hub
                    ? 'border-primary bg-primary/5 shadow-sm' 
                    : 'border-border hover:border-muted-foreground/50'
                }`}>
                  <input
                    type="radio"
                    name="sync-mode"
                    checked={wooConfig.shadow_mode && !wooConfig.use_payment_hub}
                    onChange={() => setWooConfig(prev => ({ ...prev, shadow_mode: true, use_payment_hub: false }))}
                    disabled={isSaving}
                    className="mt-1 w-5 h-5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-lg">Shadow Mode</span>
                      <Badge variant="secondary" className="text-xs">Empfohlen zum Start</Badge>
                    </div>
                    <p className="text-muted-foreground mt-1">
                      Deine Bestellungen werden synchronisiert und du siehst alles übersichtlich hier. 
                      Es werden aber <strong>keine Rechnungen erstellt</strong> und <strong>keine Zahlungen abgewickelt</strong>. 
                      Perfekt um alles erstmal zu testen!
                    </p>
                  </div>
                </label>
                
                <label className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  !wooConfig.shadow_mode && !wooConfig.use_payment_hub
                    ? 'border-primary bg-primary/5 shadow-sm' 
                    : 'border-border hover:border-muted-foreground/50'
                }`}>
                  <input
                    type="radio"
                    name="sync-mode"
                    checked={!wooConfig.shadow_mode && !wooConfig.use_payment_hub}
                    onChange={() => setWooConfig(prev => ({ ...prev, shadow_mode: false, use_payment_hub: false }))}
                    disabled={isSaving}
                    className="mt-1 w-5 h-5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-lg">Invoice Mode</span>
                    </div>
                    <p className="text-muted-foreground mt-1">
                      Für jede neue Bestellung wird automatisch eine <strong>professionelle Rechnung</strong> erstellt. 
                      Zahlungen werden weiterhin über WooCommerce abgewickelt.
                    </p>
                  </div>
                </label>

                <label className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  !wooConfig.shadow_mode && wooConfig.use_payment_hub
                    ? 'border-primary bg-primary/5 shadow-sm' 
                    : 'border-border hover:border-muted-foreground/50'
                }`}>
                  <input
                    type="radio"
                    name="sync-mode"
                    checked={!wooConfig.shadow_mode && wooConfig.use_payment_hub}
                    onChange={() => setWooConfig(prev => ({ ...prev, shadow_mode: false, use_payment_hub: true }))}
                    disabled={isSaving}
                    className="mt-1 w-5 h-5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-lg">Payment Mode</span>
                      <Badge variant="default" className="text-xs">Vollständig</Badge>
                    </div>
                    <p className="text-muted-foreground mt-1">
                      <strong>Vollständige Integration:</strong> Bestellungen werden synchronisiert, 
                      <strong> Zahlungen werden über payments.mojo abgewickelt</strong> und 
                      automatisch <strong>professionelle Rechnungen</strong> erstellt. 
                      Erfordert Stripe Connect Onboarding und WooCommerce Plugin.
                    </p>
                    {!wooConfig.shadow_mode && wooConfig.use_payment_hub && (
                      <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm">
                        <p className="font-medium mb-1">⚠️ Voraussetzungen:</p>
                        <ul className="list-disc list-inside space-y-1 text-xs">
                          <li>Stripe Connect Onboarding abgeschlossen</li>
                          <li>WooCommerce Plugin installiert und konfiguriert</li>
                          <li>Tenant ID im Plugin eingetragen</li>
                        </ul>
                      </div>
                    )}
                  </div>
                </label>
              </div>
              
              {/* Tenant ID Display for Payment Mode */}
              {!wooConfig.shadow_mode && wooConfig.use_payment_hub && activeTenant?.id && (
                <div className="p-4 rounded-lg bg-primary/5 border-2 border-primary/20">
                  <div className="flex items-center gap-2 mb-2">
                    <KeyRound className="w-5 h-5 text-primary" />
                    <span className="font-semibold text-base">Deine Tenant ID</span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Diese ID musst du im WooCommerce Plugin eintragen, damit die Zahlungsabwicklung funktioniert.
                  </p>
                  <div className="flex items-center gap-2 p-3 bg-background rounded-lg border border-border">
                    <code className="flex-1 font-mono text-sm break-all">{activeTenant.id}</code>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(activeTenant.id);
                        // Show temporary success message
                        const btn = document.activeElement as HTMLElement;
                        const originalText = btn.textContent;
                        btn.textContent = 'Kopiert!';
                        setTimeout(() => {
                          if (btn) btn.textContent = originalText;
                        }, 2000);
                      }}
                      className="shrink-0"
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    💡 Kopiere diese ID und trage sie im WooCommerce Plugin unter &quot;Tenant ID&quot; ein.
                  </p>
                </div>
              )}

              <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                💡 <strong>Tipp:</strong> Du kannst den Modus jederzeit später ändern. Wir empfehlen, 
                erstmal mit &quot;Shadow Mode&quot; zu starten und zu prüfen ob alles funktioniert.
              </p>
              
              {saveError && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {saveError}
                </div>
              )}
              
              {saveSuccess && (
                <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-500 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Erfolgreich gespeichert! Die Verbindung wird getestet...
                </div>
              )}
              
              <div className="flex gap-3 pt-2">
                {!isWooConnected && (
                  <Button 
                    variant="outline"
                    onClick={() => setSetupStep(2)}
                    disabled={isSaving}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Zurück
                  </Button>
                )}
                {isWooConnected && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      handleCancelEdit();
                      setSetupStep(1);
                    }}
                    disabled={isSaving}
                  >
                    Abbrechen
                  </Button>
                )}
                <Button 
                  onClick={handleSaveWooCommerce} 
                  disabled={isSaving || (!canProceedStep2 && !isWooConnected)} 
                  className="flex-1"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Wird verbunden...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      {isWooConnected ? 'Änderungen speichern' : 'Shop verbinden'}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* STEP 4: Post-Setup - Automatic Test & Sync with Feedback */}
        {setupStep === 4 && (
          <div className="flex flex-col items-center justify-center min-h-[400px] space-y-6">
            {/* Testing Phase */}
            {postSetupPhase === 'testing' && (
              <Card className="mojo-glass-card w-full">
                <CardContent className="p-8 text-center space-y-6">
                  <div className="w-20 h-20 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto">
                    <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-2xl font-bold">Verbindung wird getestet...</h2>
                    <p className="text-muted-foreground">
                      Wir prüfen, ob payments.mojo mit deinem Shop kommunizieren kann.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                    <span>Verbinde mit {wooConfig.base_url}...</span>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Syncing Phase */}
            {postSetupPhase === 'syncing' && (
              <Card className="mojo-glass-card w-full">
                <CardContent className="p-8 text-center space-y-6">
                  <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mx-auto">
                    <Download className="w-10 h-10 text-green-500 animate-bounce" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                      <span className="text-green-500 font-medium">Verbindung erfolgreich!</span>
                    </div>
                    <h2 className="text-2xl font-bold">Bestellungen werden geladen...</h2>
                    <p className="text-muted-foreground">
                      Wir holen jetzt deine Bestellungen aus WooCommerce ab.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Synchronisiere...</span>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Complete Phase */}
            {postSetupPhase === 'complete' && postSetupResult && (
              <Card className="mojo-glass-card w-full border-green-500/30">
                <CardContent className="p-8 text-center space-y-6">
                  <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-12 h-12 text-green-500" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-3xl font-bold mojo-text-gradient">Geschafft! 🎉</h2>
                    <p className="text-muted-foreground text-lg">
                      Dein WooCommerce-Shop ist jetzt mit payments.mojo verbunden.
                    </p>
                  </div>
                  
                  {/* Sync Results */}
                  {postSetupResult.syncResult && (
                    <div className="bg-muted/50 rounded-xl p-6 space-y-3">
                      <h3 className="font-semibold text-lg">Erste Synchronisation abgeschlossen</h3>
                      <div className="flex flex-wrap justify-center gap-4 text-sm">
                        {postSetupResult.syncResult.imported > 0 && (
                          <div className="flex items-center gap-2 bg-green-500/10 text-green-600 px-4 py-2 rounded-full">
                            <Download className="w-4 h-4" />
                            <span><strong>{postSetupResult.syncResult.imported}</strong> neue Buchungen importiert</span>
                          </div>
                        )}
                        {postSetupResult.syncResult.updated > 0 && (
                          <div className="flex items-center gap-2 bg-blue-500/10 text-blue-600 px-4 py-2 rounded-full">
                            <RefreshCw className="w-4 h-4" />
                            <span><strong>{postSetupResult.syncResult.updated}</strong> aktualisiert</span>
                          </div>
                        )}
                        {postSetupResult.syncResult.imported === 0 && postSetupResult.syncResult.updated === 0 && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Noch keine Bestellungen im Shop – bereit für die erste!</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* What happens next */}
                  <div className="text-left bg-primary/5 border border-primary/20 rounded-xl p-6 space-y-3">
                    <h3 className="font-semibold flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      Was passiert jetzt?
                    </h3>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                        <span>Neue Bestellungen werden <strong>automatisch</strong> importiert</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                        <span>Du siehst alle Buchungen übersichtlich im Dashboard</span>
                      </li>
                      {!wooConfig.shadow_mode && (
                        <li className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                          <span>Rechnungen werden automatisch erstellt</span>
                        </li>
                      )}
                    </ul>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingChannel(null);
                        setSetupStep(1);
                        setPostSetupPhase('idle');
                      }}
                      className="flex-1"
                    >
                      Weitere Kanäle hinzufügen
                    </Button>
                    <Button
                      onClick={() => router.push('/bookings')}
                      className="flex-1"
                    >
                      Zu meinen Buchungen
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Error Phase */}
            {postSetupPhase === 'error' && (
              <Card className="mojo-glass-card w-full border-destructive/30">
                <CardContent className="p-8 text-center space-y-6">
                  <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-12 h-12 text-destructive" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-2xl font-bold">Verbindung fehlgeschlagen</h2>
                    <p className="text-muted-foreground">
                      Die Einstellungen wurden gespeichert, aber die Verbindung konnte nicht hergestellt werden.
                    </p>
                  </div>
                  
                  {postSetupError && (
                    <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-sm text-destructive">
                      {postSetupError}
                    </div>
                  )}
                  
                  {/* Troubleshooting tips */}
                  <div className="text-left bg-muted/50 rounded-xl p-6 space-y-3">
                    <h3 className="font-semibold">Was du prüfen kannst:</h3>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <span className="text-primary font-bold">1.</span>
                        <span>Ist die <strong>Shop-URL</strong> korrekt? (mit https://)</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-primary font-bold">2.</span>
                        <span>Hast du die Schlüssel richtig kopiert? (ck_... und cs_...)</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-primary font-bold">3.</span>
                        <span>Hat der API-Schlüssel <strong>Lese-/Schreibrechte</strong>?</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-primary font-bold">4.</span>
                        <span>Ist dein Shop online und erreichbar?</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSetupStep(2);
                        setPostSetupPhase('idle');
                        setShowInstructions(true);
                      }}
                      className="flex-1"
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      Zugangsdaten prüfen
                    </Button>
                    <Button
                      onClick={async () => {
                        setPostSetupPhase('testing');
                        setPostSetupError(null);
                        // Retry test
                        try {
                          const testResponse = await api.post<{ success: boolean; message?: string }>(
                            `tenants/${activeTenant?.id}/channels/woocommerce/test`
                          );
                          if (testResponse.success) {
                            setPostSetupPhase('syncing');
                            const syncResponse = await api.post<{ imported: number; updated: number; errors: number }>(
                              `tenants/${activeTenant?.id}/channels/woocommerce/sync`
                            );
                            setPostSetupResult({ testSuccess: true, syncResult: syncResponse });
                            setPostSetupPhase('complete');
                          } else {
                            setPostSetupPhase('error');
                            setPostSetupError(testResponse.message || 'Verbindungstest fehlgeschlagen');
                          }
                        } catch (err) {
                          setPostSetupPhase('error');
                          setPostSetupError((err as Error).message || 'Verbindungstest fehlgeschlagen');
                        }
                        await loadChannels();
                      }}
                      className="flex-1"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Erneut versuchen
                    </Button>
                  </div>
                  
                  <p className="text-sm text-muted-foreground">
                    Immer noch Probleme?{' '}
                    <a href="mailto:support@mojo-institut.de" className="text-primary hover:underline">
                      Schreib uns – wir helfen dir!
                    </a>
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
        
        {/* Help footer - nur bei Schritten 1-3 */}
        {setupStep < 4 && (
          <div className="text-center text-sm text-muted-foreground space-y-2 pt-4">
            <p>
              Probleme bei der Einrichtung?{' '}
              <a href="mailto:support@mojo-institut.de" className="text-primary hover:underline">
                Schreib uns – wir helfen gerne!
              </a>
            </p>
          </div>
        )}
      </div>
    );
  }
  
  // Main channel list view
  return (
    <div className="flex flex-col space-y-6">
      {/* Feature Tour - Removed (use driver.js directly if needed) */}

      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">Deine Zahlungswege</h1>
          <p className="text-muted-foreground">
            Verbinde deine Shops und Systeme, um Buchungen zu empfangen.
          </p>
        </div>
        {!isPlatformView && (
          <TourButton tourId="channels" />
        )}
      </div>
      
      {/* Explanation Card */}
      <Card className="mojo-glass-card border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="text-xl font-semibold mb-2">payments.mojo – Dein All-in-One Zahlungssystem</h2>
                <p className="text-muted-foreground leading-relaxed">
                  <strong>payments.mojo</strong> ist das zentrale System für alle deine Zahlungsströme. 
                  Egal ob du einen Online-Shop (WooCommerce, Shopify), ein Point-of-Sale-System oder eine 
                  eigene Lösung betreibst – du kannst alles mit payments.mojo verbinden.
                </p>
              </div>
              <div className="bg-background/50 rounded-lg p-4 border border-primary/10">
                <p className="text-sm font-medium text-foreground mb-1">Das Besondere daran:</p>
                <p className="text-sm text-muted-foreground">
                  Alle deine Zahlungen und Buchungen laufen über eine zentrale Plattform zusammen. 
                  Du behältst dadurch eine <strong>einheitliche, übersichtliche Buchhaltung</strong> – 
                  ohne das Chaos verschiedener Plattformen und Systeme.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Connected Channels */}
      {isWooConnected && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Verbundene Kanäle</h2>
          <Card className="mojo-glass-card border-green-500/30">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                    <ShoppingCart className="w-6 h-6 text-purple-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold">WooCommerce</h3>
                      <Badge variant="default" className="bg-green-500/20 text-green-500 border-green-500/30">
                        <Wifi className="w-3 h-3 mr-1" />
                        Verbunden
                      </Badge>
                      {wooTestStatus === 'success' && (
                        <Badge variant="outline" className="border-green-500/30 text-green-500">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Test OK
                        </Badge>
                      )}
                      {wooTestStatus === 'failed' && (
                        <Badge variant="outline" className="border-destructive/30 text-destructive">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          Test fehlgeschlagen
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {wooChannelConfig?.base_url}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className={wooShadowMode ? 'border-muted-foreground/30' : 'border-blue-500/30 text-blue-500'}>
                        {wooShadowMode ? 'Nur Sync' : 'Mit Rechnungen'}
                      </Badge>
                      {!wooShadowMode && invoiceModeEnabledAt && (
                        <span className="text-xs text-muted-foreground">
                          (ab {new Date(invoiceModeEnabledAt).toLocaleDateString('de-DE')})
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground">
                      {lastSyncTime && (
                        <span>
                          Letzte Sync: {new Date(lastSyncTime).toLocaleString('de-DE')}
                        </span>
                      )}
                      {wooChannelConfig?.last_test_at && (
                        <span>
                          Letzter Test: {new Date(wooChannelConfig.last_test_at).toLocaleString('de-DE')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestConnection}
                    disabled={isTesting || isSyncing}
                  >
                    {isTesting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span className="ml-2 hidden sm:inline">Testen</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSyncOrders}
                    disabled={isSyncing || isTesting || !isWooConnected}
                  >
                    {isSyncing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span className="ml-2 hidden sm:inline">Buchungen holen</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleEditWooCommerce}
                    disabled={isSyncing || isTesting}
                  >
                    <Pencil className="w-4 h-4" />
                    <span className="ml-2 hidden sm:inline">Bearbeiten</span>
                  </Button>
                </div>
              </div>
              
              {/* Error Message */}
              {saveError && !editingChannel && (
                <div className="mt-4 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="text-sm font-medium">Fehler</span>
                  </div>
                  <p className="text-sm mt-1">{saveError}</p>
                </div>
              )}
              
              {/* Sync Result */}
              {syncResult && (
                <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm font-semibold">Synchronisation abgeschlossen</span>
                  </div>
                  <div className="text-sm text-muted-foreground space-y-1">
                    {syncResult.imported > 0 && <div>✓ {syncResult.imported} neue Buchung(en) importiert</div>}
                    {syncResult.updated > 0 && <div>✓ {syncResult.updated} Buchung(en) aktualisiert</div>}
                    {syncResult.errors > 0 && (
                      <div className="text-destructive">✗ {syncResult.errors} Fehler</div>
                    )}
                    {syncResult.imported === 0 && syncResult.updated === 0 && syncResult.errors === 0 && (
                      <div>Alles auf dem neuesten Stand – keine neuen Buchungen</div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      
      {/* Available Channels */}
      <div data-tour="channels-overview" className="space-y-3">
        <h2 className="text-lg font-semibold">
          {isWooConnected ? 'Weitere Kanäle hinzufügen' : 'Kanal verbinden'}
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {CHANNEL_OPTIONS.map((channel) => {
            // Skip WooCommerce if already connected (show in connected section)
            if (channel.id === 'woocommerce' && isWooConnected) return null;
            
            return (
              <Card 
                key={channel.id}
                className={`mojo-glass-card transition-all ${
                  channel.available 
                    ? 'cursor-pointer hover:border-primary/50 hover:shadow-glow-primary' 
                    : 'opacity-60 cursor-not-allowed'
                }`}
                onClick={() => channel.available && channel.id === 'woocommerce' && handleEditWooCommerce()}
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${channel.color}`}>
                      {channel.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{channel.name}</h3>
                        {channel.comingSoon && (
                          <Badge variant="secondary" className="text-xs">
                            Coming Soon
                          </Badge>
                        )}
                        {channel.available && (
                          <Badge variant="default" className="text-xs bg-primary/20 text-primary border-primary/30">
                            Verfügbar
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {channel.description}
                      </p>
                    </div>
                    {channel.available && (
                      <ArrowRight className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
      
      {/* Tap-to-Pay Preview Card */}
      <Card className="mojo-glass-card border-blue-500/30 bg-gradient-to-br from-blue-500/5 to-purple-500/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shrink-0">
              <Smartphone className="w-7 h-7 text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-semibold text-lg">Tap-to-Pay kommt bald!</h3>
                <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/30">
                  <Sparkles className="w-3 h-3 mr-1" />
                  v0.7
                </Badge>
              </div>
              <p className="text-muted-foreground mb-4">
                Bald kannst du Kartenzahlungen direkt mit deinem iPhone oder Android-Handy annehmen – 
                ganz ohne zusätzliches Kartenlesegerät. Perfekt für Hausbesuche, Events oder im Laden.
              </p>
              <div className="flex flex-wrap gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span>Backend bereit</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span>Stripe Connect integriert</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                  <span>App in Entwicklung</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Help text */}
      <p className="text-sm text-muted-foreground text-center pt-4">
        Brauchst du Hilfe bei der Einrichtung? Schau in unsere{' '}
        <a href="/help" className="text-primary hover:underline">Dokumentation</a>
        {' '}oder kontaktiere den Support.
      </p>
    </div>
  );
}
