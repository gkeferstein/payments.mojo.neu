'use client';

/**
 * Payment Detail Page
 * Detailed view of a single payment
 */

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { api } from '@/lib/api';
import { Payment, PaymentStatus } from '@/types';
import { format } from 'date-fns';
import { ArrowLeft } from 'lucide-react';

export default function PaymentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const paymentId = params?.id as string;
  
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!paymentId || paymentId.trim() === '') {
      setError('Zahlungs-ID ist erforderlich');
      setLoading(false);
      return;
    }

    const fetchPayment = async () => {
      try {
        setLoading(true);
        const data = await api.get<Payment>(`payments/${paymentId}`);
        setPayment(data);
      } catch (error: unknown) {
        console.error('Error fetching payment:', error);
        setError((error as Error).message || 'Fehler beim Laden der Zahlung');
      } finally {
        setLoading(false);
      }
    };

    fetchPayment();
  }, [paymentId]);

  const getStatusBadgeVariant = (status: PaymentStatus): 'default' | 'destructive' | 'secondary' => {
    switch (status) {
      case 'succeeded':
        return 'default';
      case 'pending':
      case 'processing':
      case 'requires_action':
        return 'secondary';
      case 'failed':
      case 'cancelled':
        return 'destructive';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status: PaymentStatus): string => {
    const labels: Record<PaymentStatus, string> = {
      pending: 'Ausstehend',
      processing: 'In Bearbeitung',
      requires_action: 'Aktion erforderlich',
      succeeded: 'Erfolgreich',
      failed: 'Fehlgeschlagen',
      cancelled: 'Storniert',
      completed: 'Abgeschlossen',
      refunded: 'Erstattet',
    };
    return labels[status] || status;
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p>Zahlung wird geladen...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button onClick={() => router.push('/payments')}>
            Zurück zu Zahlungen
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!payment) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <p>Zahlung nicht gefunden</p>
          <Button onClick={() => router.push('/payments')}>
            Zurück zu Zahlungen
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.push('/payments')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück
        </Button>
        <h1 className="text-4xl font-bold">
          Zahlung {payment.id.substring(0, 8)}...
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Zahlungsinformationen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">Status</p>
              <Badge variant={getStatusBadgeVariant(payment.status)}>
                {getStatusLabel(payment.status)}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Anbieter</p>
              <Badge variant="default">{payment.provider}</Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Zahlungsmethode</p>
              <p>{payment.payment_method || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Anbieter-Referenz</p>
              <p className="font-mono text-sm">{payment.provider_reference || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Bestell-ID</p>
              <Button
                variant="link"
                className="p-0 h-auto font-mono text-sm"
                onClick={() => router.push(`/orders/${payment.order_id}`)}
              >
                {payment.order_id}
              </Button>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Währung</p>
              <p>{payment.currency}</p>
            </div>
            {payment.failure_message && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Fehlermeldung</p>
                <Alert variant="destructive">
                  <AlertDescription>{payment.failure_message}</AlertDescription>
                </Alert>
              </div>
            )}
            {payment.failure_code && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Fehlercode</p>
                <p className="font-mono text-sm text-destructive">{payment.failure_code}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Beträge & Daten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">Betrag</p>
              <p className="text-2xl font-semibold">
                {new Intl.NumberFormat('de-DE', {
                  style: 'currency',
                  currency: payment.currency || 'EUR',
                }).format(payment.amount)}
              </p>
            </div>
            {payment.refunded_amount > 0 && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Erstatteter Betrag</p>
                <p className="text-lg text-destructive">
                  {new Intl.NumberFormat('de-DE', {
                    style: 'currency',
                    currency: payment.currency || 'EUR',
                  }).format(payment.refunded_amount)}
                </p>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground mb-1">Erstellt</p>
              <p>{format(new Date(payment.created_at), 'dd.MM.yyyy HH:mm')}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Aktualisiert</p>
              <p>{format(new Date(payment.updated_at), 'dd.MM.yyyy HH:mm')}</p>
            </div>
            {payment.completed_at && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Abgeschlossen</p>
                <p>{format(new Date(payment.completed_at), 'dd.MM.yyyy HH:mm')}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {(payment.redirect_url || payment.success_url || payment.cancel_url) && (
        <Card>
          <CardHeader>
            <CardTitle>URLs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {payment.redirect_url && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Weiterleitungs-URL</p>
                <p className="font-mono text-sm break-all">{payment.redirect_url}</p>
              </div>
            )}
            {payment.success_url && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Erfolgs-URL</p>
                <p className="font-mono text-sm break-all">{payment.success_url}</p>
              </div>
            )}
            {payment.cancel_url && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Abbruch-URL</p>
                <p className="font-mono text-sm break-all">{payment.cancel_url}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {payment.metadata && Object.keys(payment.metadata).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="text-sm bg-muted p-4 rounded-md overflow-auto">
              {JSON.stringify(payment.metadata, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
