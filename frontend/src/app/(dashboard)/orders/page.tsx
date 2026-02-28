'use client';

/**
 * Buchungen-Seite (ehemals Orders)
 * Optimiert für Gesundheitsprofis
 * 
 * Verwendet einheitliches Seiten-Template: PageHeader + FilterBar + Table
 */

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  Badge,
  Button,
  PageHeader,
  FilterBar,
  EmptyState,
} from '@/components/ui';
import { DemoBadge } from '@/components/ui/demo-mode-banner';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';
import { useOrders } from '@/hooks/useOrders';
import { OrderStatus } from '@/types';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { CalendarCheck, Store, Smartphone, CreditCard, ShoppingCart } from 'lucide-react';

// Status filter options
const STATUS_OPTIONS = [
  { value: 'all', label: 'Alle Status' },
  { value: 'pending', label: 'Offen' },
  { value: 'confirmed', label: 'Bestätigt' },
  { value: 'paid', label: 'Bezahlt' },
  { value: 'processing', label: 'In Arbeit' },
  { value: 'delivered', label: 'Abgeschlossen' },
  { value: 'cancelled', label: 'Storniert' },
  { value: 'refunded', label: 'Erstattet' },
];

// Freundliche Kanal-Icons
const getChannelIcon = (source: string) => {
  switch (source?.toLowerCase()) {
    case 'woocommerce':
      return <Store className="h-4 w-4" />;
    case 'pos':
      return <CreditCard className="h-4 w-4" />;
    case 'mobile':
      return <Smartphone className="h-4 w-4" />;
    default:
      return <CalendarCheck className="h-4 w-4" />;
  }
};

// Freundliche Kanal-Namen
const getChannelLabel = (source: string): string => {
  const labels: Record<string, string> = {
    woocommerce: 'Online-Shop',
    pos: 'Vor Ort',
    mobile: 'Handy',
    b2b: 'Geschäftskunden',
  };
  return labels[source?.toLowerCase()] || source || 'Sonstige';
};

export default function OrdersPage() {
  const { activeTenant, isPlatformView } = useTenant();
  const router = useRouter();
  const { data: orders = [], isLoading: loading, error } = useOrders();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const getStatusBadgeVariant = (status: OrderStatus): 'default' | 'destructive' | 'secondary' => {
    switch (status) {
      case 'paid':
      case 'delivered':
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
      shipped: 'Unterwegs',
      delivered: 'Geliefert',
      completed: 'Abgeschlossen',
      cancelled: 'Storniert',
      refunded: 'Erstattet',
    };
    return labels[status] || status;
  };

  // Filter orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch =
        !search ||
        order.id.toLowerCase().includes(search.toLowerCase()) ||
        order.source_order_id?.toLowerCase().includes(search.toLowerCase()) ||
        getChannelLabel(order.source).toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  // Description based on context
  const description = isPlatformView 
    ? 'Alle Buchungen (Platform-Ansicht)'
    : activeTenant 
      ? `Buchungen von ${activeTenant.name}`
      : 'Alle deine Buchungen auf einen Blick';

  return (
    <div className="flex flex-col gap-6">
      {/* PageHeader */}
      <PageHeader
        title="Buchungen"
        description={description}
        badge={orders.length > 0 ? orders.length : undefined}
        actions={
          !isPlatformView && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => { /* Tour temporarily disabled */ }}
              className="border-primary/50 text-primary hover:bg-primary/10 hover:border-primary transition-all duration-200"
            >
              <span className="mr-2">🎯</span>
              Tour starten
            </Button>
          )
        }
      />

      {/* FilterBar */}
      <FilterBar
        data-tour="orders-filter"
        searchPlaceholder="Buchungen suchen..."
        searchValue={search}
        onSearchChange={setSearch}
        filters={[
          {
            id: 'status',
            label: 'Status',
            value: statusFilter,
            options: STATUS_OPTIONS,
            onChange: setStatusFilter,
          },
        ]}
      />

      {/* Table */}
      <Card data-tour="orders-table" className="mojo-glass-card">
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="mt-4 text-muted-foreground">Lade Buchungen...</p>
            </div>
          ) : error ? (
            <EmptyState
              icon={<ShoppingCart className="h-6 w-6" />}
              title="Fehler beim Laden"
              description="Die Buchungen konnten nicht geladen werden. Bitte versuche es später erneut."
            />
          ) : filteredOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart className="h-6 w-6" />}
              title="Noch keine Buchungen"
              description="Sobald deine erste Zahlung eingeht, erscheint sie hier. Du behältst den Überblick, ganz ohne Papierkram."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Datum</TableHead>
                  <TableHead>Kanal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Betrag</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => router.push(`/orders/${order.id}`)}
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {format(new Date(order.created_at), 'dd. MMM yyyy', { locale: de })}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(order.created_at), 'HH:mm', { locale: de })} Uhr
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-md bg-muted">
                          {getChannelIcon(order.source)}
                        </div>
                        <span>{getChannelLabel(order.source)}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge variant={getStatusBadgeVariant(order.status)}>
                          {getStatusLabel(order.status)}
                        </Badge>
                        {order.is_demo && <DemoBadge />}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-semibold">
                        {new Intl.NumberFormat('de-DE', {
                          style: 'currency',
                          currency: order.currency || 'EUR',
                        }).format(order.grand_total)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
