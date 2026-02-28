'use client';

/**
 * Platform Settings Page
 * 
 * Identical to account.mojo admin/settings page
 * Shows platform configuration and status for Platform Admins
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AppContext';
import { useRouter } from 'next/navigation';
import { getPlatformSettings, api, getApiBase } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Input } from '@/components/ui';
import {
  Settings,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Database,
  Server,
  Mail,
  Shield,
  Globe,
  Zap,
  Copy,
  ExternalLink,
  Info,
  CreditCard,
  Users,
  Send,
  Loader2,
  BarChart3,
} from 'lucide-react';
// ============================================================================
// Email Service Card Component
// ============================================================================

interface EmailStatus {
  fromEmail?: string;
  error?: string;
  [key: string]: unknown;
}

interface EmailStats {
  totalSent?: number;
  last24h?: number;
  last7d?: number;
  byType?: Record<string, number>;
  [key: string]: unknown;
}

function EmailServiceCard() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const fetchEmailData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statusRes, statsRes] = await Promise.all([
        api.get<{ data: EmailStatus }>('email/status'),
        api.get<{ data: EmailStats }>('email/stats'),
      ]);
      setStatus(statusRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Error fetching email data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmailData();
  }, [fetchEmailData]);

  const sendTestEmail = async () => {
    if (!testEmail) return;
    
    setIsTesting(true);
    setTestResult(null);
    
    try {
      await api.post('email/test', { email: testEmail });
      setTestResult({ success: true, message: 'Test-E-Mail erfolgreich gesendet!' });
    } catch (error: unknown) {
      const errorMessage = (error as { message?: string })?.message || 'Fehler beim Senden';
      setTestResult({ success: false, message: errorMessage });
    } finally {
      setIsTesting(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-pink-500" />
          E-Mail Service (Resend)
        </CardTitle>
        <CardDescription>
          Automatische E-Mails: Willkommen, Reminder, Milestones
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Connection Status */}
        <div className="p-4 rounded-lg border border-border bg-secondary/50">
          <div className="flex items-center justify-between mb-3">
            <p className="font-medium">Verbindungsstatus</p>
            {status?.connected ? (
              <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-500">
                <CheckCircle className="w-3.5 h-3.5" />
                Verbunden
              </span>
            ) : status?.configured ? (
              <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-amber-500/10 text-amber-500">
                <AlertTriangle className="w-3.5 h-3.5" />
                API Key ungültig
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-red-500/10 text-red-500">
                <XCircle className="w-3.5 h-3.5" />
                Nicht konfiguriert
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">API Key</p>
              <p className="font-medium">{status?.configured ? '✅ Gesetzt' : '❌ Nicht gesetzt'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Absender</p>
              <p className="font-mono text-xs">{status?.fromEmail || 'N/A'}</p>
            </div>
          </div>
          {status?.error && (
            <p className="text-xs text-red-500 mt-2">Fehler: {status.error}</p>
          )}
        </div>

        {/* Email Statistics */}
        {stats && (
          <div className="p-4 rounded-lg border border-border bg-secondary/50">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-blue-500" />
              <p className="font-medium">E-Mail Statistiken</p>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 rounded-lg bg-background">
                <p className="text-2xl font-bold text-primary">{stats.totalSent || 0}</p>
                <p className="text-xs text-muted-foreground">Gesamt</p>
              </div>
              <div className="p-3 rounded-lg bg-background">
                <p className="text-2xl font-bold text-green-500">{stats.last24h || 0}</p>
                <p className="text-xs text-muted-foreground">24h</p>
              </div>
              <div className="p-3 rounded-lg bg-background">
                <p className="text-2xl font-bold text-blue-500">{stats.last7d || 0}</p>
                <p className="text-xs text-muted-foreground">7 Tage</p>
              </div>
            </div>
            {stats.byType && Object.keys(stats.byType).length > 0 && (
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground mb-2">Nach Typ:</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(stats.byType).map(([type, count]) => (
                    <span key={type} className="px-2 py-1 rounded text-xs bg-background">
                      {type}: {count as number}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Test Email */}
        <div className="p-4 rounded-lg border border-border bg-secondary/50">
          <div className="flex items-center gap-2 mb-3">
            <Send className="w-4 h-4 text-purple-500" />
            <p className="font-medium">Test-E-Mail senden</p>
          </div>
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="test@example.com"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              className="flex-1"
            />
            <Button
              onClick={sendTestEmail}
              disabled={!testEmail || isTesting || !status?.connected}
              size="sm"
            >
              {isTesting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4 mr-1" />
                  Senden
                </>
              )}
            </Button>
          </div>
          {testResult && (
            <p className={`text-xs mt-2 ${testResult.success ? 'text-green-500' : 'text-red-500'}`}>
              {testResult.message}
            </p>
          )}
          {!status?.connected && (
            <p className="text-xs text-muted-foreground mt-2">
              Konfiguriere RESEND_API_KEY und RESEND_FROM_EMAIL in der .env
            </p>
          )}
        </div>

        {/* Email Types Info */}
        <div className="p-4 rounded-lg border border-border bg-secondary/50">
          <p className="font-medium mb-3">Automatische E-Mails</p>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
              <span><strong>Willkommen</strong> - Nach E-Mail-Eingabe im Onboarding</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
              <span><strong>Reminder</strong> - 1, 2, 4, 7 Tage wenn Stripe nicht abgeschlossen</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
              <span><strong>Stripe Complete</strong> - Nach erfolgreichem Stripe Onboarding</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
              <span><strong>Milestones</strong> - Erste Zahlung, 1.000€, 5.000€, 10.000€</span>
            </div>
          </div>
        </div>

        {/* Refresh Button */}
        <Button variant="outline" size="sm" onClick={fetchEmailData} className="w-full">
          <RefreshCw className="w-4 h-4 mr-2" />
          Aktualisieren
        </Button>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function PlatformSettingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [copiedText, setCopiedText] = useState<string | null>(null);
  interface PlatformSettings {
    warnings?: string[];
    system?: {
      version?: string;
      nodeVersion?: string;
      uptime?: number;
      nodeEnv?: string;
      host?: string;
      port?: number;
    };
    database?: {
      type?: string;
      version?: string;
      status?: 'up' | 'down';
      host?: string;
      port?: string;
      name?: string;
      urlMasked?: string;
    };
    environment?: {
      frontendUrl?: string;
      mockMode?: boolean;
      mockModeWarning?: boolean;
      [key: string]: unknown;
    };
    features?: {
      sandboxMode?: boolean;
      [key: string]: unknown;
    };
    services?: {
      auth?: {
        configured?: boolean;
        url?: string;
      };
      stripe?: {
        apiKeyConfigured?: boolean;
        url?: string;
      };
      [key: string]: unknown;
    };
    webhooks?: {
      stripe?: {
        configured?: boolean;
        usingDevDefault?: boolean;
      };
      internalApi?: {
        configured?: boolean;
        usingDevDefault?: boolean;
      };
      [key: string]: unknown;
    };
    server?: {
      rateLimit?: {
        max?: number;
        timeWindow?: string;
      };
      compression?: {
        enabled?: boolean;
        threshold?: number;
      };
      security?: {
        helmet?: boolean;
        csp?: boolean;
      };
      cors?: {
        origins?: string[];
      };
      [key: string]: unknown;
    };
    [key: string]: unknown;
  }
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Memoize is_platform_admin to avoid unnecessary re-renders
  const isPlatformAdmin = useMemo(() => user?.is_platform_admin || false, [user?.is_platform_admin]);

  // Redirect non-admins
  useEffect(() => {
    if (!authLoading && user && !isPlatformAdmin) {
      router.push('/dashboard');
    }
  }, [authLoading, user, isPlatformAdmin, router]);

  // Fetch settings - only when user becomes platform admin (avoid infinite loop)
  useEffect(() => {
    if (isPlatformAdmin) {
      let cancelled = false;
      const fetchSettings = async () => {
        try {
          setIsLoading(true);
          const data = await getPlatformSettings();
          if (!cancelled) {
            setSettings(data);
          }
        } catch (error) {
          if (!cancelled) {
            console.error('Error fetching platform settings:', error);
          }
        } finally {
          if (!cancelled) {
            setIsLoading(false);
          }
        }
      };
      fetchSettings();
      
      return () => {
        cancelled = true;
      };
    }
  }, [isPlatformAdmin]); // Only depend on isPlatformAdmin, not the whole user object

  const refetch = useCallback(async () => {
    if (isPlatformAdmin) {
      setIsLoading(true);
      try {
        const data = await getPlatformSettings();
        setSettings(data);
      } catch (error) {
        console.error('Error fetching platform settings:', error);
      } finally {
        setIsLoading(false);
      }
    }
  }, [isPlatformAdmin]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Zugriff verweigert
            </CardTitle>
            <CardDescription>
              Du hast keine Berechtigung für den Platform Admin Bereich.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Fehler
            </CardTitle>
            <CardDescription>
              Konfiguration konnte nicht geladen werden.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <>
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
              <Settings className="w-8 h-8 text-primary" />
              Platform Einstellungen
            </h1>
            <p className="text-muted-foreground">
              Konfiguration und Status von payments.mojo - Nur für Platform Admins
            </p>
          </div>
          <Button onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Aktualisieren
          </Button>
        </div>
      </div>

      {/* Warnings */}
      {settings.warnings && settings.warnings.length > 0 && (
        <div className="mb-6">
          <Card className="border-amber-500 bg-amber-50 dark:bg-amber-950/20">
            <CardHeader>
              <CardTitle className="text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Sicherheitswarnungen
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {settings.warnings.map((warning: string, index: number) => (
                  <li key={index} className="text-sm text-amber-600 dark:text-amber-300">
                    • {warning}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-6">
        {/* System Information */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server className="h-5 w-5 text-blue-500" />
                System-Informationen
              </CardTitle>
              <CardDescription>Basis-Informationen über den Server</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Version</p>
                  <p className="font-mono font-medium">{settings.system?.version}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Node.js Version</p>
                  <p className="font-mono font-medium">{settings.system?.nodeVersion}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Uptime</p>
                  <p className="font-medium">{formatUptime(settings.system?.uptime ?? 0)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Umgebung</p>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    settings.system?.nodeEnv === 'production' 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-secondary text-secondary-foreground'
                  }`}>
                    {settings.system?.nodeEnv}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Host</p>
                  <p className="font-mono font-medium">{settings.system?.host}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Port</p>
                  <p className="font-mono font-medium">{settings.system?.port}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Database Status */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5 text-green-500" />
                Datenbank
              </CardTitle>
              <CardDescription>Datenbank-Verbindungsstatus</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <div className="flex items-center gap-2 mt-1">
                    {settings.database?.status === 'up' ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500" />
                    )}
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      settings.database?.status === 'up' 
                        ? 'bg-green-500/10 text-green-500' 
                        : 'bg-red-500/10 text-red-500'
                    }`}>
                      {settings.database?.status === 'up' ? 'Verbunden' : 'Nicht verbunden'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Host</p>
                  <p className="font-mono font-medium">{settings.database?.host}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Port</p>
                  <p className="font-mono font-medium">{settings.database?.port}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Datenbank</p>
                  <p className="font-mono font-medium">{settings.database?.name}</p>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Connection String (maskiert)</p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-sm bg-secondary/50 px-3 py-2 rounded flex-1">
                    {settings.database?.urlMasked}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(settings.database?.urlMasked ?? "", 'Connection String')}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Environment Configuration */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-purple-500" />
                Umgebungs-Konfiguration
              </CardTitle>
              <CardDescription>Environment-Variablen und Konfiguration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Frontend URL</p>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="font-mono font-medium flex-1">{settings.environment?.frontendUrl}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(settings.environment?.frontendUrl ?? "", 'Frontend URL')}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Sandbox Mode</p>
                  <div className="flex items-center gap-2 mt-1">
                    {settings.features?.sandboxMode ? (
                      <>
                        <CheckCircle className="w-5 h-5 text-green-500" />
                        <span className="px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-500">Aktiv</span>
                        {settings.environment?.mockModeWarning && (
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                        )}
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5 text-gray-500" />
                        <span className="px-2 py-1 rounded text-xs font-medium bg-secondary text-secondary-foreground">Inaktiv</span>
                      </>
                    )}
                  </div>
                  {settings.environment?.mockModeWarning && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      ⚠️ Sandbox Mode ist in Production aktiviert!
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Services */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-500" />
                Externe Services
              </CardTitle>
              <CardDescription>Konfiguration der verbundenen Services</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Auth Service */}
              <div className="p-4 rounded-lg border border-border bg-secondary/50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-500" />
                    <p className="font-medium">Auth Service (auth.mojo)</p>
                  </div>
                  {settings.services?.auth?.configured ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground font-mono">{settings.services?.auth?.url}</p>
              </div>

              {/* Stripe Service */}
              <div className="p-4 rounded-lg border border-border bg-secondary/50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-indigo-500" />
                    <p className="font-medium">Stripe</p>
                  </div>
                  {settings.services?.stripe?.apiKeyConfigured ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground font-mono">{settings.services?.stripe?.url}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  API Key: {settings.services?.stripe?.apiKeyConfigured ? '✅ Gesetzt' : '❌ Nicht gesetzt'}
                </p>
              </div>

              {/* Auth Service */}
              <div className="p-4 rounded-lg border border-border bg-secondary/50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-purple-500" />
                    <p className="font-medium">Auth (auth.mojo)</p>
                  </div>
                  {settings.services?.auth?.configured ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground font-mono">{settings.services?.auth?.url}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Status: {settings.services?.auth?.configured ? '✅ Konfiguriert' : '❌ Nicht konfiguriert'}
                </p>
              </div>

            </CardContent>
          </Card>
        </div>

        {/* Email Service - Erweitert */}
        <EmailServiceCard />

        {/* Server Configuration */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server className="h-5 w-5 text-indigo-500" />
                Server-Konfiguration
              </CardTitle>
              <CardDescription>Rate Limiting, CORS, Compression, Security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Rate Limiting</p>
                  <p className="text-sm">
                    {settings.server?.rateLimit?.max || 'N/A'} Requests pro {settings.server?.rateLimit?.timeWindow || 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Compression</p>
                  <div className="flex items-center gap-2">
                    {settings.server?.compression?.enabled ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <p className="text-sm">Aktiv (Threshold: {settings.server?.compression.threshold || 'N/A'} bytes)</p>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-gray-500" />
                        <p className="text-sm">Inaktiv</p>
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Security Headers</p>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {settings.server?.security?.helmet ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-gray-500" />
                      )}
                      <p className="text-sm">Helmet: {settings.server?.security?.helmet ? 'Aktiv' : 'Inaktiv'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {settings.server?.security?.csp ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-gray-500" />
                      )}
                      <p className="text-sm">CSP: {settings.server?.security?.csp ? 'Aktiv' : 'Inaktiv'}</p>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">CORS Origins</p>
                  <div className="space-y-1">
                    {settings.server?.cors?.origins?.map((origin: string, index: number) => (
                      <p key={index} className="text-xs font-mono bg-secondary/50 px-2 py-1 rounded">
                        {origin}
                      </p>
                    )) || <p className="text-sm text-muted-foreground">Keine CORS-Origins konfiguriert</p>}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Webhooks */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-orange-500" />
                Webhook-Konfiguration
              </CardTitle>
              <CardDescription>Status der Webhook-Secrets</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/50">
                <div>
                  <p className="font-medium">Stripe Webhook</p>
                  {settings.webhooks?.stripe?.usingDevDefault && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      ⚠️ Verwendet Dev-Default
                    </p>
                  )}
                </div>
                {settings.webhooks?.stripe?.configured ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-500" />
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/50">
                <div>
                  <p className="font-medium">Internal API Secret</p>
                  {settings.webhooks?.internalApi?.usingDevDefault && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      ⚠️ Verwendet Dev-Default
                    </p>
                  )}
                </div>
                {settings.webhooks?.internalApi?.configured ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-500" />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Features */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-cyan-500" />
                Feature Flags
              </CardTitle>
              <CardDescription>Aktive Features und Flags</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/50">
                <div>
                  <p className="font-medium">Sandbox Mode</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Verwendet Stripe Test-Keys für Development
                  </p>
                </div>
                {settings.features?.sandboxMode ? (
                  <span className="px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-500">Aktiv</span>
                ) : (
                  <span className="px-2 py-1 rounded text-xs font-medium bg-secondary text-secondary-foreground">Inaktiv</span>
                )}
              </div>
              {settings.features?.registrationOpen !== undefined && (
                <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/50">
                  <div>
                    <p className="font-medium">Registrierung</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Neue Kunden-Registrierungen erlauben
                    </p>
                  </div>
                  {settings.features?.registrationOpen ? (
                    <span className="px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-500">Offen</span>
                  ) : (
                    <span className="px-2 py-1 rounded text-xs font-medium bg-amber-500/10 text-amber-500">Geschlossen (Warteliste)</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Waitlist Management */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-purple-500" />
                Wartelisten-Verwaltung
              </CardTitle>
              <CardDescription>
                Verwalte Einträge auf der Warteliste
                {settings.features?.waitlistEnabled !== false ? (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-600">
                    <CheckCircle className="w-3 h-3" />
                    Aktiviert
                  </span>
                ) : (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-red-500/10 text-red-600">
                    <XCircle className="w-3 h-3" />
                    Deaktiviert
                  </span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Status: {settings.features?.waitlistEnabled !== false ? (
                    <span className="text-green-600 font-medium">Aktiviert</span>
                  ) : (
                    <span className="text-red-600 font-medium">Deaktiviert</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Um die Waitlist zu aktivieren/deaktivieren, setze die Environment-Variable{' '}
                  <code className="px-1 py-0.5 bg-muted rounded">WAITLIST_ENABLED</code> im Backend.
                  <br />
                  <code className="px-1 py-0.5 bg-muted rounded">WAITLIST_ENABLED=false</code> deaktiviert die Waitlist.
                </p>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => router.push('/platform-settings/waitlist')}
                  disabled={settings.features?.waitlistEnabled === false}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Zur Wartelisten-Verwaltung
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Health Check Links */}
        <div>
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5 text-blue-500" />
                Health Checks
              </CardTitle>
              <CardDescription>Links zu Health Check Endpoints</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.open(`${getApiBase()}/health`, '_blank')}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Health Check
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.open(`${getApiBase()}/platform/health`, '_blank')}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Platform Health Check
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
