'use client';

/**
 * Order Detail Page - Benutzerfreundlich für Laien
 * Zeigt Bestelldetails in einfacher, verständlicher Form
 */

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from '@/components/ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { api } from '@/lib/api';
import { Order, OrderStatus, Customer } from '@/types';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  ArrowLeft,
  FileText,
  Info,
  Package,
  Euro,
  Calendar,
  ShoppingCart,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Receipt,
  User,
  MapPin
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface Invoice {
  id: string;
  invoice_number?: string;
  type: 'standard' | 'credit_note';
  status: string;
  grand_total: number;
  currency: string;
  created_at: string;
}

export default function OrderDetailPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = params?.id as string;
  
  const [order, setOrder] = useState<Order | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId || orderId.trim() === '') {
      setError('Bestell-ID ist erforderlich');
      setLoading(false);
      return;
    }
    fetchData();
  }, [orderId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch order
      const orderData = await api.get<Order>(`orders/${orderId}`);
      setOrder(orderData);
      
      // Fetch customer if customer_id is available
      // KISS: Fallback zu Order-Metadaten, wenn Customer nicht gefunden wird
      if (orderData.customer_id) {
        try {
          const customerData = await api.get<Customer>(`customers/${orderData.customer_id}`);
          setCustomer(customerData);
        } catch (error: unknown) {
          // Customer nicht gefunden (404) oder anderer Fehler
          // Das ist OK - verwende Fallback zu Order-Metadaten (siehe getCustomerInfo)
          if (process.env.NODE_ENV === 'development') {
            const errorMessage = (error as { message?: string })?.message || 'Unknown error';
            console.warn('[OrderDetailPage] Failed to fetch customer', {
              customerId: orderData.customer_id,
              orderId: orderId,
              error: errorMessage,
              hasMetadata: !!orderData.metadata,
            });
          }
          setCustomer(null);
          // Customer wird aus Order-Metadaten extrahiert (siehe getCustomerInfo)
        }
      }
      
      // Fetch invoices separately to handle errors gracefully
      try {
        const invoicesData = await api.get<Invoice[]>(`invoices/order/${orderId}`);
        setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
      } catch {
        console.warn('Failed to fetch invoices');
        setInvoices([]);
      }
    } catch (error: unknown) {
      console.error('Error fetching data:', error);
      setError((error as Error).message || 'Fehler beim Laden der Bestellung');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeVariant = (status: OrderStatus): 'default' | 'destructive' | 'secondary' => {
    switch (status) {
      case 'paid':
      case 'completed':
        return 'default';
      case 'pending':
      case 'processing':
        return 'secondary';
      case 'cancelled':
      case 'refunded':
        return 'destructive';
      default:
        return 'default';
    }
  };

  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case 'paid':
      case 'completed':
      case 'delivered':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'pending':
      case 'processing':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      case 'cancelled':
      case 'refunded':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-600" />;
    }
  };

  const getStatusDescription = (status: OrderStatus): string => {
    const descriptions: Record<OrderStatus, string> = {
      pending: 'Die Bestellung wurde erhalten und wartet auf Bearbeitung.',
      confirmed: 'Die Bestellung wurde bestätigt und wird vorbereitet.',
      paid: 'Die Zahlung wurde erfolgreich erhalten.',
      processing: 'Die Bestellung wird aktuell bearbeitet.',
      shipped: 'Die Bestellung wurde versendet.',
      delivered: 'Die Bestellung wurde erfolgreich geliefert.',
      completed: 'Die Bestellung ist vollständig abgeschlossen.',
      cancelled: 'Die Bestellung wurde storniert.',
      refunded: 'Die Zahlung wurde zurückerstattet.',
    };
    return descriptions[status] || 'Status unbekannt';
  };

  const getInvoiceStatusVariant = (status: string): 'default' | 'secondary' | 'destructive' => {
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

  const getStatusLabel = (status: OrderStatus): string => {
    const labels: Record<OrderStatus, string> = {
      pending: 'Ausstehend',
      confirmed: 'Bestätigt',
      paid: 'Bezahlt',
      processing: 'In Bearbeitung',
      shipped: 'Versandt',
      delivered: 'Geliefert',
      completed: 'Abgeschlossen',
      cancelled: 'Storniert',
      refunded: 'Erstattet',
    };
    return labels[status] || status;
  };

  const getInvoiceStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      draft: 'Entwurf',
      issued: 'Ausgestellt',
      paid: 'Bezahlt',
      cancelled: 'Storniert',
      void: 'Ungültig',
    };
    return labels[status] || status;
  };

  // Get customer info from customer record or fallback to metadata
  const getCustomerInfo = () => {
    // Prefer customer record if available
    if (customer) {
      const name = customer.first_name || customer.last_name 
        ? [customer.first_name, customer.last_name].filter(Boolean).join(' ')
        : customer.name || null;
      return {
        id: customer.id,
        name,
        email: customer.email,
        phone: customer.phone,
        company: customer.company,
      };
    }
    
    // Fallback to order metadata
    if (!order?.metadata) return null;
    const meta = order.metadata as Record<string, unknown>;
    
    // Check for billing info from WooCommerce
    const billingFirstName = meta.billing_first_name as string | undefined;
    const billingLastName = meta.billing_last_name as string | undefined;
    const billingEmail = meta.billing_email as string | undefined;
    const billingPhone = meta.billing_phone as string | undefined;
    const billingCompany = meta.billing_company as string | undefined;
    
    if (billingEmail || billingFirstName || billingLastName) {
      return {
        id: null,
        name: [billingFirstName, billingLastName].filter(Boolean).join(' ') || null,
        email: billingEmail || null,
        phone: billingPhone || null,
        company: billingCompany || null,
      };
    }
    
    // Legacy fallback
    return {
      id: null,
      name: (meta.customer_name || meta.name) as string | null || null,
      email: (meta.customer_email || meta.email) as string | null || null,
      phone: null,
      company: null,
    };
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Button variant="outline" onClick={() => router.push('/orders')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Bestellungen
        </Button>
        <Card className="mojo-glass-card">
          <CardContent className="p-12 text-center">
            <div className="inline-block">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="mt-6 text-muted-foreground">Bestellung wird geladen...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/orders')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Bestellungen
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Fehler</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/orders')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Bestellungen
        </Button>
        <Card className="mojo-glass-card">
          <CardContent className="p-12 text-center">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">Bestellung nicht gefunden</p>
            <p className="text-muted-foreground mt-2">
              Die angeforderte Bestellung konnte nicht gefunden werden.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const customerInfo = getCustomerInfo();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={() => router.push('/orders')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Bestelldetails</h1>
          <p className="text-muted-foreground mt-1">
            Vom {format(new Date(order.created_at), 'dd. MMMM yyyy', { locale: de })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {getStatusIcon(order.status)}
          <Badge variant={getStatusBadgeVariant(order.status)} className="text-base px-4 py-2">
            {getStatusLabel(order.status)}
          </Badge>
        </div>
      </div>

      {/* Status Info */}
      <Alert className="mojo-glass-card">
        <Info className="h-4 w-4" />
        <AlertTitle>Aktueller Status</AlertTitle>
        <AlertDescription>
          {getStatusDescription(order.status)}
        </AlertDescription>
      </Alert>

      {/* Read-Only Warning */}
      {order.is_readonly && (
        <Alert variant="warning" className="mojo-glass-card">
          <Info className="h-4 w-4" />
          <AlertTitle>Externe Bestellung</AlertTitle>
          <AlertDescription>
            Diese Bestellung wird von {order.source === 'woocommerce' ? 'WooCommerce' : order.source} verwaltet. 
            Änderungen müssen im ursprünglichen System vorgenommen werden.
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bestellte Artikel */}
          {order.items && order.items.length > 0 && (
            <Card className="mojo-glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Bestellte Artikel
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {order.items.map((item, index) => (
                    <div 
                      key={index} 
                      className="flex items-start justify-between p-4 bg-muted/50 rounded-lg border"
                    >
                      <div className="flex-1">
                        <p className="font-semibold text-lg">{item.name}</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Menge: {item.quantity} × {formatCurrency(item.unit_price, order.currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg">
                          {formatCurrency((item.quantity || 1) * (item.unit_price || 0), order.currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Rechnungen */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Rechnungen
              </CardTitle>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Noch keine Rechnung vorhanden
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Ein Rechnungsentwurf wird automatisch erstellt, sobald die Bestellung abgeschlossen ist.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => router.push(`/invoices/${invoice.id}`)}
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <FileText className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold">
                            {invoice.invoice_number || 'Entwurf'}
                            {invoice.type === 'credit_note' && (
                              <span className="ml-2 text-sm text-red-600 font-normal">(Gutschrift)</span>
                            )}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(invoice.created_at), 'dd.MM.yyyy', { locale: de })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge variant={getInvoiceStatusVariant(invoice.status)}>
                          {getInvoiceStatusLabel(invoice.status)}
                        </Badge>
                        <span className={`font-bold text-lg ${invoice.type === 'credit_note' ? 'text-red-600' : ''}`}>
                          {formatCurrency(invoice.grand_total, invoice.currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Sidebar Info */}
        <div className="space-y-6">
          {/* Preisübersicht */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Euro className="h-5 w-5" />
                Preisübersicht
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Zwischensumme</span>
                <span>{formatCurrency(order.subtotal, order.currency)}</span>
              </div>
              {order.tax_total > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">MwSt.</span>
                  <span>{formatCurrency(order.tax_total, order.currency)}</span>
                </div>
              )}
              {order.shipping_total > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Versand</span>
                  <span>{formatCurrency(order.shipping_total, order.currency)}</span>
                </div>
              )}
              {order.discount_total > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Rabatt</span>
                  <span>-{formatCurrency(order.discount_total, order.currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-4 mt-2">
                <span className="font-bold text-lg">Gesamtbetrag</span>
                <span className="font-bold text-lg text-primary">
                  {formatCurrency(order.grand_total, order.currency)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Bestellinformationen */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5" />
                Bestellinformationen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Bestelldatum</p>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">
                    {format(new Date(order.created_at), 'dd. MMMM yyyy, HH:mm', { locale: de })} Uhr
                  </p>
                </div>
              </div>
              {order.source && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Bestellquelle</p>
                  <p className="font-medium capitalize">
                    {order.source === 'woocommerce' ? 'WooCommerce Shop' : order.source}
                  </p>
                </div>
              )}
              {customerInfo && (customerInfo.name || customerInfo.email) && (
                <div className="border-t pt-4">
                  <p className="text-sm text-muted-foreground mb-2">Kunde</p>
                  {customerInfo.id ? (
                    // Linked customer - clickable
                    <div 
                      className="p-3 bg-muted/50 rounded-lg border cursor-pointer hover:bg-muted transition-colors"
                      onClick={() => router.push(`/customers/${customerInfo.id}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <User className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {customerInfo.name && (
                            <p className="font-medium truncate">{customerInfo.name}</p>
                          )}
                          {customerInfo.email && (
                            <p className="text-sm text-muted-foreground truncate">{customerInfo.email}</p>
                          )}
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          Profil →
                        </Badge>
                      </div>
                    </div>
                  ) : (
                    // Unlinked customer info (from metadata)
                    <div className="p-3 bg-muted/30 rounded-lg border border-dashed">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {customerInfo.name && (
                            <p className="font-medium truncate">{customerInfo.name}</p>
                          )}
                          {customerInfo.email && (
                            <p className="text-sm text-muted-foreground truncate">{customerInfo.email}</p>
                          )}
                          {customerInfo.phone && (
                            <p className="text-xs text-muted-foreground">{customerInfo.phone}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
