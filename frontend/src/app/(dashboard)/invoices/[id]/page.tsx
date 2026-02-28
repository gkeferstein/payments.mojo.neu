'use client';

/**
 * Invoice Detail Page
 * Invoices are managed automatically based on order status
 */

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { api, getApiBase } from '@/lib/api';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { ArrowLeft, Download, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface InvoiceItem {
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  tax_rate: number;
  tax_amount: number;
}

interface Invoice {
  id: string;
  order_id: string;
  invoice_number?: string;
  type: 'standard' | 'credit_note';
  status: 'draft' | 'issued' | 'paid' | 'cancelled' | 'void';
  original_invoice_id?: string;
  customer_snapshot: {
    first_name?: string;
    last_name?: string;
    company?: string;
    email?: string;
    address_line1?: string;
    city?: string;
    postal_code?: string;
    country?: string;
  };
  invoice_items: InvoiceItem[];
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  currency: string;
  issued_at?: string;
  paid_at?: string;
  created_at: string;
  pdf_path?: string;
}

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const invoiceId = params?.id as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invoiceId) {
      fetchInvoice();
    }
  }, [invoiceId]);

  const fetchInvoice = async () => {
    try {
      setLoading(true);
      const invoiceData = await api.get<Invoice>(`invoices/${invoiceId}`);
      setInvoice(invoiceData);
    } catch (error: unknown) {
      console.error('Error fetching invoice:', error);
      setError((error as Error).message || 'Fehler beim Laden der Rechnung');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const apiKey = localStorage.getItem('apiKey') || '';
      
      const response = await fetch(`${getApiBase()}/invoices/${invoiceId}/pdf`, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error('Fehler beim Herunterladen der PDF');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice?.invoice_number || 'rechnung'}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error: unknown) {
      console.error('Error downloading PDF:', error);
      setError('Fehler beim Herunterladen der PDF');
    } finally {
      setDownloading(false);
    }
  };

  const getStatusBadgeVariant = (status: string): 'default' | 'secondary' | 'destructive' => {
    switch (status) {
      case 'paid':
      case 'issued':
        return 'default';
      case 'draft':
        return 'secondary';
      case 'cancelled':
      case 'void':
        return 'destructive';
      default:
        return 'default';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">Rechnung wird geladen...</CardContent>
      </Card>
    );
  }

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      draft: 'Entwurf',
      issued: 'Ausgestellt',
      paid: 'Bezahlt',
      cancelled: 'Storniert',
      void: 'Ungültig',
    };
    return labels[status] || status.toUpperCase();
  };

  if (error && !invoice) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/invoices')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Rechnungen
        </Button>
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/invoices')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Rechnungen
        </Button>
        <Card>
          <CardContent className="p-8 text-center">Rechnung nicht gefunden</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.push('/invoices')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Zurück
          </Button>
          <h1 className="text-2xl font-bold">
            {invoice.invoice_number || 'Rechnungsentwurf'}
          </h1>
          <Badge variant={getStatusBadgeVariant(invoice.status)}>
            {getStatusLabel(invoice.status)}
          </Badge>
          {invoice.type === 'credit_note' && (
            <Badge variant="destructive">Gutschrift</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {invoice.status !== 'draft' && (
            <Button variant="outline" onClick={handleDownloadPdf} disabled={downloading}>
              {downloading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              PDF herunterladen
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {invoice.status === 'draft' && (
        <Alert>
          <FileText className="h-4 w-4" />
          <AlertDescription>
            Diese Rechnung ist noch ein Entwurf. Sie wird automatisch finalisiert, wenn die Bestellung abgeschlossen ist.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Rechnungsdetails</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rechnungs-ID</span>
              <span className="font-mono text-sm">{invoice.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Bestellung</span>
              <Button 
                variant="link" 
                className="h-auto p-0 font-mono text-sm"
                onClick={() => router.push(`/orders/${invoice.order_id}`)}
              >
                {invoice.order_id.substring(0, 8)}...
                <ExternalLink className="ml-1 h-3 w-3" />
              </Button>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Typ</span>
              <span>{invoice.type === 'credit_note' ? 'Gutschrift' : 'Standard-Rechnung'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Erstellt</span>
              <span>{format(new Date(invoice.created_at), 'PPpp', { locale: de })}</span>
            </div>
            {invoice.issued_at && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ausgestellt</span>
                <span>{format(new Date(invoice.issued_at), 'PPpp', { locale: de })}</span>
              </div>
            )}
            {invoice.paid_at && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bezahlt</span>
                <span>{format(new Date(invoice.paid_at), 'PPpp', { locale: de })}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kunde</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoice.customer_snapshot && Object.keys(invoice.customer_snapshot).length > 0 ? (
              <>
                {invoice.customer_snapshot.company && (
                  <p className="font-medium">{invoice.customer_snapshot.company}</p>
                )}
                <p>
                  {invoice.customer_snapshot.first_name} {invoice.customer_snapshot.last_name}
                </p>
                {invoice.customer_snapshot.address_line1 && (
                  <p>{invoice.customer_snapshot.address_line1}</p>
                )}
                {(invoice.customer_snapshot.postal_code || invoice.customer_snapshot.city) && (
                  <p>
                    {invoice.customer_snapshot.postal_code} {invoice.customer_snapshot.city}
                  </p>
                )}
                {invoice.customer_snapshot.country && (
                  <p>{invoice.customer_snapshot.country}</p>
                )}
                {invoice.customer_snapshot.email && (
                  <p className="text-muted-foreground">{invoice.customer_snapshot.email}</p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">Keine Kundendaten verfügbar</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rechnungsposten</CardTitle>
        </CardHeader>
        <CardContent>
          {!invoice.invoice_items || invoice.invoice_items.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">Keine Posten</p>
          ) : (
            <div className="space-y-4">
              {invoice.invoice_items.map((item, index) => (
                <div key={index} className="flex justify-between border-b pb-4 last:border-0">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.quantity}x @ {formatCurrency(item.unit_price, invoice.currency)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(item.total_price, invoice.currency)}</p>
                    {item.tax_amount !== 0 && (
                      <p className="text-sm text-muted-foreground">
                        Steuer: {formatCurrency(item.tax_amount, invoice.currency)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Summen</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Zwischensumme</span>
            <span>{formatCurrency(invoice.subtotal, invoice.currency)}</span>
          </div>
          {invoice.tax_total !== 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Steuer</span>
              <span>{formatCurrency(invoice.tax_total, invoice.currency)}</span>
            </div>
          )}
          {invoice.shipping_total !== 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Versand</span>
              <span>{formatCurrency(invoice.shipping_total, invoice.currency)}</span>
            </div>
          )}
          {invoice.discount_total !== 0 && (
            <div className="flex justify-between text-green-600">
              <span>Rabatt</span>
              <span>-{formatCurrency(Math.abs(invoice.discount_total), invoice.currency)}</span>
            </div>
          )}
          <div className="flex justify-between border-t pt-4 text-lg font-bold">
            <span>Gesamtsumme</span>
            <span className={invoice.type === 'credit_note' ? 'text-red-500' : ''}>
              {formatCurrency(invoice.grand_total, invoice.currency)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
