'use client';

/**
 * Steuerplaner - Coming Soon
 * Die vollständige Implementierung ist in /docs/steuerplaner-implementation.tsx archiviert
 */

import Link from 'next/link';
import { Calculator, ArrowLeft, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui';

export default function SteuerplanerComingSoon() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8">
      <Card className="max-w-md w-full text-center">
        <CardContent className="pt-8 pb-6 space-y-6">
          <div className="inline-flex p-4 rounded-full bg-primary/10 mx-auto">
            <Calculator className="h-10 w-10 text-primary" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Steuerplaner</h1>
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span className="text-sm">Coming Soon</span>
            </div>
          </div>

          <p className="text-muted-foreground text-sm">
            Der Steuerplaner wird gerade finalisiert. 
            Bald kannst du hier deine Steuerrücklagen basierend auf deinen echten Einnahmen planen.
          </p>

          <Link 
            href="/roadmap"
            className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Zur Roadmap
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
