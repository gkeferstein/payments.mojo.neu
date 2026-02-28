'use client';

/**
 * Profile Page
 * User profile management
 */

import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label } from '@/components/ui';
import { useAuth } from '@/contexts/AppContext';
import { api } from '@/lib/api';
import { RefreshCw, Loader2, CheckCircle, AlertCircle, Edit2, X, Check } from 'lucide-react';
import { useState, useEffect } from 'react';

export default function ProfilePage() {
  const { user, isLoading } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Initialisiere Formular-Werte wenn User-Daten geladen werden
  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
    }
  }, [user]);
  
  const handleRefresh = () => {
    setIsRefreshing(true);
    // Clerk updates automatically - just reload the page for fresh data
    window.location.reload();
  };

  const handleStartEdit = () => {
    setIsEditing(true);
    setMessage(null);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    // Zurücksetzen auf ursprüngliche Werte
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
    }
    setMessage(null);
  };

  const handleSave = async () => {
    if (!user) return;

    setIsSaving(true);
    setMessage(null);

    try {
      // Versuche verschiedene API-Endpunkte für das Update
      // Unterstütze sowohl snake_case als auch camelCase
      const updateData: Record<string, string> = {};
      if (firstName !== user.first_name) {
        updateData.first_name = firstName;
        updateData.firstName = firstName; // camelCase Fallback
      }
      if (lastName !== user.last_name) {
        updateData.last_name = lastName;
        updateData.lastName = lastName; // camelCase Fallback
      }

      // Versuche PATCH auth/me oder PUT auth/profile
      try {
        await api.patch('auth/me', updateData);
      } catch {
        // Fallback: Versuche PUT auth/profile
        try {
          await api.put('auth/profile', updateData);
        } catch {
          // Wenn beide fehlschlagen, versuche es mit auth.mojo redirect
          throw new Error('API-Endpunkt nicht verfügbar. Bitte ändere deinen Namen über auth.mojo-institut.de/profile');
        }
      }

      setMessage({ type: 'success', text: 'Name erfolgreich aktualisiert!' });
      setIsEditing(false);
      
      // Nach 3 Sekunden Nachricht ausblenden und Seite neu laden
      setTimeout(() => {
        setMessage(null);
        window.location.reload();
      }, 3000);
    } catch (error: unknown) {
      console.error('Failed to update profile:', error);
      const errorMessage = (error as { message?: string })?.message || 'Fehler beim Aktualisieren des Namens';
      setMessage({ 
        type: 'error', 
        text: errorMessage 
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-4xl font-bold">Profil</h1>
        <p className="text-muted-foreground">
          Verwalte dein Profil und Einstellungen
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Profil-Informationen</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Aktualisieren
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <div
              className={`flex items-center gap-2 p-3 rounded-lg ${
                message.type === 'success'
                  ? 'bg-green-500/10 text-green-600 border border-green-500/20'
                  : 'bg-red-500/10 text-red-600 border border-red-500/20'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <span className="text-sm">{message.text}</span>
            </div>
          )}

          {user && (
            <>
              {/* Name - Bearbeitbar */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="firstName" className="text-sm font-medium text-muted-foreground">
                    Vorname
                  </Label>
                  {!isEditing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleStartEdit}
                      className="h-8 px-2"
                    >
                      <Edit2 className="h-3 w-3 mr-1" />
                      Bearbeiten
                    </Button>
                  )}
                </div>
                {isEditing ? (
                  <div className="space-y-4">
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="Vorname"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={isSaving}
                      className="text-lg"
                    />
                    <div>
                      <Label htmlFor="lastName" className="text-sm font-medium text-muted-foreground">
                        Nachname
                      </Label>
                      <Input
                        id="lastName"
                        type="text"
                        placeholder="Nachname"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        disabled={isSaving}
                        className="text-lg mt-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={handleSave}
                        disabled={isSaving}
                        size="sm"
                        className="gap-2"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Speichern...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4" />
                            Speichern
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleCancelEdit}
                        disabled={isSaving}
                        size="sm"
                        className="gap-2"
                      >
                        <X className="h-4 w-4" />
                        Abbrechen
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-lg">
                      {(user.first_name || user.last_name) 
                        ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                        : user.name || user.email || 'Nicht verfügbar'}
                    </p>
                    {(user.first_name || user.last_name) && (
                      <div className="mt-2 text-sm text-muted-foreground">
                        {user.first_name && <span>Vorname: {user.first_name}</span>}
                        {user.first_name && user.last_name && <span className="mx-2">•</span>}
                        {user.last_name && <span>Nachname: {user.last_name}</span>}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">E-Mail</label>
                <p className="text-lg">{user.email}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Rolle</label>
                <p className="text-lg">
                  {user.is_platform_admin ? 'Platform Admin' : 'Tenant Admin'}
                </p>
              </div>
              {user.tenant_id && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Tenant ID</label>
                  <p className="text-lg font-mono text-sm">{user.tenant_id}</p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-muted-foreground">API Key ID</label>
                <p className="text-lg font-mono text-sm">{user.api_key_id}</p>
              </div>
            </>
          )}
          <div className="pt-4 border-t space-y-3">
            <p className="text-xs text-muted-foreground">
              Weitere Einstellungen findest du auf{' '}
              <a
                href="https://auth.mojo-institut.de/profile"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                auth.mojo-institut.de
              </a>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* DSGVO-Rechte Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Deine Rechte (DSGVO)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            {/* Datenauskunft & Export */}
            <div className="flex items-start justify-between p-3 bg-slate-50 rounded-lg">
              <div>
                <p className="font-medium text-sm">Daten verwalten (Art. 15, 20)</p>
                <p className="text-xs text-muted-foreground">Auskunft erhalten und Daten exportieren</p>
              </div>
              <a
                href="https://auth.mojo-institut.de/data"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline whitespace-nowrap font-medium"
              >
                Datenportal öffnen →
              </a>
            </div>

            {/* Kontolöschung */}
            <div className="flex items-start justify-between p-3 bg-red-50 rounded-lg border border-red-100">
              <div>
                <p className="font-medium text-sm text-red-700">Konto löschen (Art. 17)</p>
                <p className="text-xs text-red-600/80">Lösche dein Konto und alle zugehörigen Daten</p>
              </div>
              <a
                href="https://auth.mojo-institut.de/data"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-red-600 hover:underline whitespace-nowrap font-medium"
              >
                Konto löschen →
              </a>
            </div>
          </div>

          <p className="text-xs text-muted-foreground pt-2 border-t">
            Mehr Informationen findest du in unserer{' '}
            <a href="/datenschutz" className="text-primary hover:underline">Datenschutzerklärung</a>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}



