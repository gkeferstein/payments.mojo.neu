'use client';

/**
 * Kunden-Detail-Seite
 * Zeigt Kundendetails und alle Bestellungen des Kunden
 */

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from '@/components/ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { api } from '@/lib/api';
import { Customer, Order, OrderStatus } from '@/types';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Building2,
  MapPin,
  ShoppingCart,
  AlertCircle,
  Calendar,
  Euro,
  FileText,
  ExternalLink
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export default function CustomerDetailPage() {
  const router = useRouter();
  const params = useParams();
  const customerId = params?.id as string;
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerId || customerId.trim() === '') {
      setError('Kunden-ID ist erforderlich');
      setLoading(false);
      return;
    }
    fetchData();
  }, [customerId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch customer
      const customerData = await api.get<Customer>(`customers/${customerId}`);
      setCustomer(customerData);
      
      // Fetch customer's orders
      try {
        const ordersData = await api.get<Order[]>(`customers/${customerId}/orders`);
        setOrders(Array.isArray(ordersData) ? ordersData : []);
      } catch {
        console.warn('Failed to fetch customer orders');
        setOrders([]);
      }
    } catch (error: unknown) {
      console.error('Error fetching data:', error);
      setError((error as Error).message || 'Fehler beim Laden des Kunden');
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

  const getStatusLabel = (status: OrderStatus): string => {
    const labels: Record<OrderStatus, string> = {
      pending: 'Offen',
      confirmed: 'Bestätigt',
      paid: 'Bezahlt',
      processing: 'In Arbeit',
      shipped: 'Versandt',
      delivered: 'Geliefert',
      completed: 'Abgeschlossen',
      cancelled: 'Storniert',
      refunded: 'Erstattet',
    };
    return labels[status] || status;
  };

  // Get customer display name
  const getCustomerName = (): string => {
    if (!customer) return '';
    if (customer.first_name || customer.last_name) {
      return [customer.first_name, customer.last_name].filter(Boolean).join(' ');
    }
    if (customer.name) {
      return customer.name;
    }
    return customer.email;
  };

  // Calculate totals
  const totalSpent = orders.reduce((sum, order) => sum + (order.grand_total || 0), 0);
  const orderCount = orders.length;

  if (loading) {
    return (
      <div className="space-y-6">
        <Button variant="outline" onClick={() => router.push('/customers')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Kunden
        </Button>
        <Card className="mojo-glass-card">
          <CardContent className="p-12 text-center">
            <div className="inline-block">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="mt-6 text-muted-foreground">Kunde wird geladen...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !customer) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/customers')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Kunden
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Fehler</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push('/customers')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück zu Kunden
        </Button>
        <Card className="mojo-glass-card">
          <CardContent className="p-12 text-center">
            <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">Kunde nicht gefunden</p>
            <p className="text-muted-foreground mt-2">
              Der angeforderte Kunde konnte nicht gefunden werden.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={() => router.push('/customers')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zurück
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{getCustomerName()}</h1>
          <p className="text-muted-foreground mt-1">
            Kunde seit {format(new Date(customer.created_at), 'MMMM yyyy', { locale: de })}
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Orders */}
        <div className="lg:col-span-2 space-y-6">
          {/* Orders Card */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Bestellungen ({orderCount})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <div className="text-center py-8">
                  <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Noch keine Bestellungen vorhanden
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Datum</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Betrag</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow
                        key={order.id}
                        className="cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => router.push(`/orders/${order.id}`)}
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {format(new Date(order.created_at), 'dd.MM.yyyy', { locale: de })}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(order.created_at), 'HH:mm', { locale: de })} Uhr
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(order.status)}>
                            {getStatusLabel(order.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(order.grand_total, order.currency)}
                        </TableCell>
                        <TableCell>
                          <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Customer Info */}
        <div className="space-y-6">
          {/* Stats */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Euro className="h-5 w-5" />
                Übersicht
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bestellungen</span>
                <span className="font-semibold">{orderCount}</span>
              </div>
              <div className="flex justify-between border-t pt-4">
                <span className="text-muted-foreground">Gesamtumsatz</span>
                <span className="font-bold text-primary">{formatCurrency(totalSpent)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Kontaktdaten
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">E-Mail</p>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium break-all">{customer.email}</p>
                </div>
              </div>
              
              {customer.phone && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Telefon</p>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{customer.phone}</p>
                  </div>
                </div>
              )}

              {customer.company && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Firma</p>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{customer.company}</p>
                  </div>
                </div>
              )}

              {(customer.address_line1 || customer.city) && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Adresse</p>
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      {customer.address_line1 && <p>{customer.address_line1}</p>}
                      {customer.address_line2 && <p>{customer.address_line2}</p>}
                      {(customer.postal_code || customer.city) && (
                        <p>{[customer.postal_code, customer.city].filter(Boolean).join(' ')}</p>
                      )}
                      {customer.country && <p>{customer.country}</p>}
                    </div>
                  </div>
                </div>
              )}

              {customer.vat_number && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">USt-IdNr.</p>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{customer.vat_number}</p>
                  </div>
                </div>
              )}

              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-1">Angelegt am</p>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">
                    {format(new Date(customer.created_at), 'dd. MMMM yyyy', { locale: de })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

