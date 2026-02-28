'use client';

/**
 * Stripe Value Proposition Dialog
 * Zeigt dem Kunden den Wert von Stripe + payments.mojo in Kombination
 * Bevor man zu Stripe weitergeleitet wird
 */

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Button,
} from '@/components/ui';
import { Shield, CheckCircle2, Sparkles, Zap, FileText, BarChart3, ExternalLink } from 'lucide-react';

interface StripeValuePropositionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void;
}

export function StripeValuePropositionDialog({
  open,
  onOpenChange,
  onContinue,
}: StripeValuePropositionDialogProps) {
  const handleContinue = () => {
    onOpenChange(false);
    onContinue();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-3xl font-bold mojo-text-gradient-primary">
            Warum Stripe + payments.mojo?
          </DialogTitle>
          <DialogDescription className="text-base mt-2">
            Die perfekte Kombination für sichere Zahlungen und einfache Buchhaltung
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-6">
          {/* Stripe Vorteile */}
          <div className="p-6 rounded-lg bg-gradient-to-r from-[#635bff]/10 to-[#635bff]/5 border border-[#635bff]/20">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-[#635bff] flex items-center justify-center shrink-0">
                <svg className="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.83 1.617-2.388 1.617-1.977 0-4.962-.858-7.13-2.045L3.27 22.14c1.873 1.023 5.242 1.998 8.767 1.998 2.64 0 4.828-.7 6.34-1.87 1.666-1.295 2.522-3.278 2.522-5.75 0-4.172-2.522-5.917-6.923-7.369z"/>
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-semibold mb-3 text-[#635bff]">
                  Stripe: Profi für Zahlungsannahme
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <Shield className="h-5 w-5 text-[#635bff] shrink-0 mt-0.5" />
                    <span>
                      <strong>Alle Lizenzen & Sicherheitsanforderungen:</strong> Stripe erfüllt alle 
                      internationalen Standards (PCI-DSS Level 1, PSD2, etc.)
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-5 w-5 text-[#635bff] shrink-0 mt-0.5" />
                    <span>
                      <strong>Maximale Sicherheit:</strong> Alle Zahlungsdaten deiner Kunden bleiben 
                      sicher bei Stripe – du speicherst keine sensiblen Daten selbst.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-[#635bff] shrink-0 mt-0.5" />
                    <span>
                      <strong>Weltweite Zahlungsmethoden:</strong> Kreditkarten, Apple Pay, Google Pay 
                      und mehr – alles aus einer Hand.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* payments.mojo Vorteile */}
          <div className="p-6 rounded-lg bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-semibold mb-3 text-primary">
                  payments.mojo: Spezialist für deutsche Buchhaltung
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>
                      <strong>1-Klick Zahlung:</strong> Einfache Integration – keine komplexe 
                      Stripe-API-Programmierung nötig.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <BarChart3 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>
                      <strong>1-Klick Steuerreport:</strong> Automatische GoBD-konforme 
                      Rechnungen und Steuerberater-Exporte – speziell für Deutschland.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>
                      <strong>1-Klick Auswertungen:</strong> Transparente, einfache Abrechnung 
                      für Selbstständige und Unternehmer in Deutschland.
                    </span>
                  </li>
                </ul>
                <div className="mt-4 p-4 bg-primary/5 rounded-lg border border-primary/10">
                  <p className="text-sm text-muted-foreground">
                    <strong>Ohne payments.mojo</strong> bräuchtest du für eine eigene Stripe-Einbindung 
                    eigene Entwickler und viele tausend Euro extra Kosten. Wir machen alles in einem – 
                    einfach und transparent.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Zusammenfassung */}
          <div className="p-6 rounded-lg bg-gradient-to-r from-green-500/10 to-green-500/5 border border-green-500/20">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
              <div>
                <h4 className="font-semibold text-green-600 mb-1">
                  Das Beste aus beiden Welten
                </h4>
                <p className="text-sm text-muted-foreground">
                  Stripe sorgt für sichere Zahlungen, payments.mojo für einfache deutsche Buchhaltung. 
                  Zusammen die perfekte Lösung für dein Business.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-6 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Später
          </Button>
          <Button onClick={handleContinue} className="bg-[#635bff] hover:bg-[#635bff]/90">
            <ExternalLink className="mr-2 h-4 w-4" />
            Weiter zu Stripe
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

