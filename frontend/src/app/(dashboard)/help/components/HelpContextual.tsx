'use client';

/**
 * HelpContextual Component
 * Zeigt kontextbezogene Hilfe basierend auf dem Onboarding-Status
 */

import { Card, CardContent, Button, Badge } from '@/components/ui';
import { AlertCircle, CheckCircle, ArrowRight, Sparkles } from 'lucide-react';
import Link from 'next/link';

interface ContextualHint {
  id: string;
  title: string;
  description: string;
  action: { label: string; href: string };
  type: 'warning' | 'info' | 'success';
  priority: number;
}

interface HelpContextualProps {
  isStripeConnected: boolean;
  hasShopConnected: boolean;
  hasTeamMembers: boolean;
  hasInvoices: boolean;
}

export function HelpContextual({
  isStripeConnected,
  hasShopConnected,
  hasTeamMembers,
  hasInvoices,
}: HelpContextualProps) {
  const hints: ContextualHint[] = [];

  // Check Stripe
  if (!isStripeConnected) {
    hints.push({
      id: 'stripe',
      title: 'Stripe verbinden',
      description: 'Verbinde Stripe, um Kartenzahlungen zu empfangen und Auszahlungen zu erhalten.',
      action: { label: 'Jetzt verbinden', href: '/settings/payment-providers' },
      type: 'warning',
      priority: 1,
    });
  }

  // Check Shop
  if (!hasShopConnected) {
    hints.push({
      id: 'shop',
      title: 'Shop verbinden',
      description: 'Verbinde deinen WooCommerce-Shop, um Buchungen automatisch zu synchronisieren.',
      action: { label: 'Shop einrichten', href: '/settings/channels' },
      type: 'info',
      priority: 2,
    });
  }

  // Success message if both are done
  if (isStripeConnected && hasShopConnected) {
    hints.push({
      id: 'success',
      title: 'Alles eingerichtet! 🎉',
      description: 'Dein Zahlungssystem ist vollständig eingerichtet. Du kannst jetzt Zahlungen empfangen.',
      action: { label: 'Dashboard öffnen', href: '/dashboard' },
      type: 'success',
      priority: 10,
    });
  }

  // Sort by priority
  const sortedHints = hints.sort((a, b) => a.priority - b.priority);
  const topHint = sortedHints[0];

  if (!topHint) return null;

  const getColors = (type: ContextualHint['type']) => {
    switch (type) {
      case 'warning':
        return {
          border: 'border-amber-500/30',
          bg: 'bg-amber-500/5',
          icon: 'text-amber-500',
          iconBg: 'bg-amber-500/10',
        };
      case 'success':
        return {
          border: 'border-emerald-500/30',
          bg: 'bg-emerald-500/5',
          icon: 'text-emerald-500',
          iconBg: 'bg-emerald-500/10',
        };
      default:
        return {
          border: 'border-blue-500/30',
          bg: 'bg-blue-500/5',
          icon: 'text-blue-500',
          iconBg: 'bg-blue-500/10',
        };
    }
  };

  const colors = getColors(topHint.type);
  const Icon = topHint.type === 'success' ? CheckCircle : topHint.type === 'warning' ? AlertCircle : Sparkles;

  return (
    <Card className={`mojo-glass-card ${colors.border} ${colors.bg}`}>
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl ${colors.iconBg}`}>
            <Icon className={`h-6 w-6 ${colors.icon}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold">{topHint.title}</h3>
              {topHint.type === 'warning' && (
                <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-600">
                  Empfohlen
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              {topHint.description}
            </p>
            <Link href={topHint.action.href}>
              <Button size="sm" variant={topHint.type === 'success' ? 'outline' : 'default'} className="gap-2">
                {topHint.action.label}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Additional hints */}
        {sortedHints.length > 1 && topHint.type !== 'success' && (
          <div className="mt-4 pt-4 border-t border-border/50">
            <p className="text-xs text-muted-foreground mb-2">Weitere Schritte:</p>
            <div className="flex flex-wrap gap-2">
              {sortedHints.slice(1, 3).map(hint => (
                <Link key={hint.id} href={hint.action.href}>
                  <Badge 
                    variant="outline" 
                    className="cursor-pointer hover:bg-muted transition-colors"
                  >
                    {hint.title}
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

