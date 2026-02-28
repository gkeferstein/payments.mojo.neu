'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Button, Input, Label } from '@/components/ui';
import { Mail, Loader2, AlertCircle, X, Clock, Sparkles, Bell } from 'lucide-react';
import { joinWaitlist } from '@/lib/waitlist';

interface WaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WaitlistModal({ isOpen, onClose }: WaitlistModalProps) {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await joinWaitlist(email);
      setPosition(result.position);
      setSuccess(true);
      
      // Nach 8 Sekunden schließen (mehr Zeit zum Lesen)
      setTimeout(() => {
        onClose();
        setEmail('');
        setSuccess(false);
        setPosition(null);
      }, 8000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ein Fehler ist aufgetreten');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm" 
        onClick={onClose} 
      />
      <div className="relative w-full max-w-md bg-background rounded-xl shadow-2xl border border-border overflow-hidden">
        {/* Header Gradient */}
        <div className="bg-gradient-to-r from-primary to-purple-500 p-6 text-white">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-white/20 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold">
              {success ? 'Du bist dabei!' : 'Warteliste'}
            </h2>
          </div>
          <p className="text-white/80 text-sm">
            {success 
              ? 'Wir melden uns bald bei dir!' 
              : 'Sichere dir deinen Platz'}
          </p>
        </div>

        <div className="p-6">
          {success ? (
            <div className="text-center">
              {/* Position Anzeige */}
              <div className="mb-6 p-6 bg-gradient-to-br from-primary/10 to-purple-500/10 rounded-xl border border-primary/20">
                <p className="text-sm text-muted-foreground mb-2">Deine Position</p>
                <p className="text-5xl font-bold text-primary mb-2">#{position}</p>
                <p className="text-xs text-muted-foreground">auf der Warteliste</p>
              </div>
              
              {/* Was passiert als nächstes */}
              <div className="space-y-3 text-left mb-6">
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Mail className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Bestätigung per E-Mail</p>
                    <p className="text-xs text-muted-foreground">Du erhältst gleich eine Bestätigung</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Bell className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Benachrichtigung bei Freischaltung</p>
                    <p className="text-xs text-muted-foreground">Sobald du dran bist, erfährst du es sofort</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Sparkles className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">~2 Wochen Wartezeit</p>
                    <p className="text-xs text-muted-foreground">Wir onboarden regelmäßig neue Kunden</p>
                  </div>
                </div>
              </div>

              <Button onClick={onClose} variant="outline" className="w-full">
                Verstanden
              </Button>
            </div>
          ) : (
            <>
              <p className="text-muted-foreground text-sm mb-6">
                Wir nehmen aktuell neue Kunden in Batches auf, um jedem die beste Erfahrung zu bieten. 
                Trage dich ein und wir informieren dich per E-Mail, sobald du dran bist.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="waitlist-email">E-Mail-Adresse</Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="waitlist-email"
                      type="email"
                      placeholder="deine@email.de"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isLoading}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isLoading || !email}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Wird eingetragen...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Platz sichern
                    </>
                  )}
                </Button>
              </form>
              
              <p className="text-xs text-muted-foreground text-center mt-4">
                Kein Spam. Nur eine E-Mail, wenn du dran bist.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );

  // Render modal in a portal to ensure it's above everything
  return createPortal(modalContent, document.body);
}



