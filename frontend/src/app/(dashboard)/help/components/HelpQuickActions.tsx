'use client';

/**
 * HelpQuickActions Component
 * Schnellzugriff auf häufige Aktionen
 */

import { Card, CardContent } from '@/components/ui';
import { 
  ShoppingCart, CreditCard, Users, FileText, 
  ArrowRight, Zap
} from 'lucide-react';
import Link from 'next/link';
import { QuickAction } from '../data/help-content';

const iconMap: Record<string, React.ReactNode> = {
  'ShoppingCart': <ShoppingCart className="w-6 h-6" />,
  'CreditCard': <CreditCard className="w-6 h-6" />,
  'Users': <Users className="w-6 h-6" />,
  'FileText': <FileText className="w-6 h-6" />,
  'Zap': <Zap className="w-6 h-6" />,
};

interface HelpQuickActionsProps {
  actions: QuickAction[];
}

export function HelpQuickActions({ actions }: HelpQuickActionsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {actions.map(action => {
        const icon = iconMap[action.icon] || <Zap className="w-6 h-6" />;
        
        return (
          <Link key={action.id} href={action.href}>
            <Card className="mojo-glass-card h-full cursor-pointer hover:border-primary/50 hover:shadow-glow-primary transition-all group">
              <CardContent className="p-5 flex flex-col items-center text-center gap-3">
                <div className={`w-14 h-14 rounded-xl ${action.bgColor} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <div className={action.color}>
                    {icon}
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{action.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">{action.description}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

