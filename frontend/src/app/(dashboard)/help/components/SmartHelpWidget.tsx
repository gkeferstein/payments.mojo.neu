'use client';

/**
 * SmartHelpWidget Component
 * Integration with Self-Help API for automatic diagnosis
 * "Stelle eine Frage zu deinen Daten – wir finden die Antwort automatisch"
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button, Input } from '@/components/ui';
import { Sparkles, Send, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { DiagnosisResult } from '@/types';

interface SmartHelpWidgetProps {
  initialQuery?: string;
}

export function SmartHelpWidget({ initialQuery = '' }: SmartHelpWidgetProps) {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // TODO: Implement diagnoseQuery endpoint in backend
      // For now, return a placeholder response
      const diagnosisResult: DiagnosisResult = {
        question: query.trim(),
        status: 'warning',
        findings: [
          {
            type: 'info',
            message: 'Die Smart Help Funktion ist derzeit in Entwicklung.',
          },
        ],
        suggestedActions: [
          {
            action: 'external',
            label: 'Support kontaktieren',
            target: 'mailto:support@mojo-institut.de',
          },
        ],
      };
      setResult(diagnosisResult);
    } catch (err) {
      console.error('Diagnosis error:', err);
      setError(
        'Die Diagnose konnte nicht durchgeführt werden. Bitte versuche es erneut oder kontaktiere den Support.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleActionClick = (action: import('@/types').SuggestedAction) => {
    if (action.action === 'navigate' && action.target) {
      window.location.href = action.target;
    } else if (action.action === 'external' && action.target) {
      window.open(action.target, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="mojo-glass-card border-primary/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Smart Help</CardTitle>
              <CardDescription>
                Stelle eine Frage zu deinen Daten – wir finden die Antwort automatisch
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-2">
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="z.B. Warum wurde für Bestellung 202923 keine Rechnung ausgestellt?"
                className="flex-1"
                disabled={loading}
              />
              <Button type="submit" disabled={loading || !query.trim()}>
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Beispiele: &quot;Warum fehlt die Rechnung für Order XYZ?&quot;, &quot;Warum funktioniert die Shop-Synchronisierung
              nicht?&quot;
            </p>
          </form>
        </CardContent>
      </Card>

      {error && (
        <Card className="mojo-glass-card border-red-500/30 bg-red-500/5">
          <CardContent className="p-4">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card className="mojo-glass-card border-primary/30">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <CardTitle className="text-lg">Diagnose-Ergebnis</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">{result.question}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.findings && result.findings.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Erkenntnisse:</h4>
                <ul className="space-y-2">
                  {result.findings.map((finding, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="text-sm">•</span>
                      <div className="flex-1">
                        <p className="text-sm">{finding.message}</p>
                        {finding.details && (
                          <p className="text-xs text-muted-foreground mt-1">{finding.details}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.suggestedActions && result.suggestedActions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Empfohlene Aktionen:</h4>
                <div className="flex flex-wrap gap-2">
                  {result.suggestedActions.map((action, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      onClick={() => handleActionClick(action)}
                      className="gap-2"
                    >
                      {action.label}
                      {action.action === 'external' ? (
                        <Send className="w-3 h-3" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

