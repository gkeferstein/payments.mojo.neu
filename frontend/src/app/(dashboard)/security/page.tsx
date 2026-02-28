'use client';

/**
 * Security Page
 * User security settings - password change only
 * 
 * Note: 2FA and Active Sessions management removed as per requirements
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button, Input, Label } from '@/components/ui';
import { api } from '@/lib/api';
import { Lock, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

export default function SecurityPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    // Validation
    if (newPassword.length < 8) {
      setMessage({ type: 'error', text: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Die Passwörter stimmen nicht überein.' });
      return;
    }

    try {
      setIsSubmitting(true);
      await api.post('auth/change-password', {
        currentPassword,
        newPassword,
      });
      
      setMessage({ type: 'success', text: 'Passwort erfolgreich geändert!' });
      // Clear form
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: unknown) {
      console.error('Failed to change password:', error);
      const errorMessage = (error as { message?: string })?.message || 'Unbekannter Fehler';
      setMessage({ 
        type: 'error', 
        text: `Fehler beim Ändern des Passworts: ${errorMessage}. Bitte versuche es erneut.` 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-4xl font-bold">Sicherheit</h1>
        <p className="text-muted-foreground">
          Verwalte deine Sicherheitseinstellungen
        </p>
      </div>

      {/* Password Change */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Passwort ändern
          </CardTitle>
          <CardDescription>
            Ändere dein Passwort regelmäßig, um dein Konto sicher zu halten.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="currentPassword">Aktuelles Passwort</Label>
              <Input
                id="currentPassword"
                type="password"
                placeholder="Aktuelles Passwort"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={isSubmitting}
                autoComplete="current-password"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="newPassword">Neues Passwort (min. 8 Zeichen)</Label>
              <Input
                id="newPassword"
                type="password"
                placeholder="Neues Passwort (min. 8 Zeichen)"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isSubmitting}
                autoComplete="new-password"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="confirmPassword">Passwort wiederholen</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Passwort wiederholen"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isSubmitting}
                autoComplete="new-password"
                className="mt-1"
              />
            </div>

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

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Wird gespeichert...
                </>
              ) : (
                'Passwort ändern'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Info about account management */}
      <Card>
        <CardHeader>
          <CardTitle>Weitere Sicherheitseinstellungen</CardTitle>
          <CardDescription>
            Für erweiterte Sicherheitseinstellungen gehe zu:
          </CardDescription>
        </CardHeader>
        <CardContent>
          <a
            href="https://auth.mojo-institut.de/security"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:underline inline-flex items-center gap-1"
          >
            auth.mojo-institut.de
          </a>
          <p className="text-xs text-muted-foreground mt-2">
            Dort kannst du deine Sicherheitseinstellungen verwalten (2FA, Sessions, Passwort).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

