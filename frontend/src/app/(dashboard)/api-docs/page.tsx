'use client';

/**
 * API Documentation Page
 * API documentation (placeholder)
 */

import { Card, CardContent, CardHeader, CardTitle, Button } from '@/components/ui';
import { ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AppContext';

export default function ApiDocsPage() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-4xl font-bold">API Dokumentation</h1>
        <p className="text-muted-foreground">
          Dokumentation für die Payments Hub API
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>API v1 Dokumentation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Die vollständige API-Dokumentation wird in einer zukünftigen Version verfügbar sein.
          </p>
          <div className="space-y-2">
            <p className="text-sm font-medium">Verfügbare Endpunkte:</p>
            <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
              <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/orders</code> - Liste aller Orders</li>
              <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/payments</code> - Liste aller Payments</li>
              <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/settings</code> - Settings abrufen</li>
              <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/api-keys</code> - API Keys auflisten</li>
              <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/providers</code> - Payment Providers auflisten</li>
              {/* Platform Admin only endpoint - hidden from regular tenants */}
              {user?.is_platform_admin === true && (
                <li><code className="bg-muted px-1 py-0.5 rounded">GET /api/v1/tenants</code> - Tenants auflisten (nur Platform Admins)</li>
              )}
            </ul>
          </div>
          <div className="pt-4 border-t">
            <p className="text-sm text-muted-foreground mb-2">
              Für detaillierte Informationen zu den einzelnen Endpunkten siehe die Backend-Dokumentation.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



