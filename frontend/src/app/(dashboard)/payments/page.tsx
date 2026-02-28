'use client';

/**
 * Zahlungen-Seite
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
import { useTenant } from '@/contexts/TenantContext';
import { usePayments } from '@/hooks/usePayments';
import { Payment, PaymentStatus } from '@/types';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { Smartphone, Globe, ShoppingCart, CreditCard } from 'lucide-react';

// Status filter options
const STATUS_OPTIONS = [
  { value: 'all', label: 'Alle Status' },
  { value: 'pending', label: 'Ausstehend' },
  { value: 'processing', label: 'In Bearbeitung' },
  { value: 'requires_action', label: 'Aktion erforderlich' },
  { value: 'succeeded', label: 'Erfolgreich' },
  { value: 'failed', label: 'Fehlgeschlagen' },
  { value: 'cancelled', label: 'Storniert' },
  { value: 'refunded', label: 'Erstattet' },
];

export default function PaymentsPage() {
  const { activeTenant, isPlatformView } = useTenant();
  const router = useRouter();
  const { data: payments = [], isLoading: loading, error } = usePayments();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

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

  // Get payment source badge
  const getSourceBadge = (payment: Payment) => {
    const source = payment.metadata?.source as string | undefined;
    
    if (source === 'terminal_mobile' || source === 'pos') {
      return (
        <Badge variant="outline" className="ml-2 border-blue-500/30 text-blue-500">
          <Smartphone className="w-3 h-3 mr-1" />
          Tap-to-Pay
        </Badge>
      );
    }
    
    if (source === 'woocommerce' || source === 'shopify') {
      return (
        <Badge variant="outline" className="ml-2 border-purple-500/30 text-purple-500">
          <ShoppingCart className="w-3 h-3 mr-1" />
          Shop
        </Badge>
      );
    }
    
    if (source === 'checkout' || source === 'online') {
      return (
        <Badge variant="outline" className="ml-2 border-green-500/30 text-green-500">
          <Globe className="w-3 h-3 mr-1" />
          Online
        </Badge>
      );
    }
    
    return null;
  };

  // Filter payments
  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const matchesSearch =
        !search ||
        payment.id.toLowerCase().includes(search.toLowerCase()) ||
        payment.provider_reference?.toLowerCase().includes(search.toLowerCase()) ||
        payment.order_id.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || payment.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [payments, search, statusFilter]);

  // Description based on context
  const description = isPlatformView 
    ? 'Alle Zahlungen (Platform-Ansicht)'
    : activeTenant 
      ? `Zahlungen von ${activeTenant.name}`
      : 'Alle deine Zahlungen auf einen Blick';

  return (
    <div className="flex flex-col gap-6">
      {/* PageHeader */}
      <PageHeader
        title="Zahlungen"
        description={description}
        badge={payments.length > 0 ? payments.length : undefined}
        showAppLogo
        appId="payments"
        showTitleAsProduct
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
        data-tour="payments-filter"
        searchPlaceholder="Zahlungen suchen..."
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
      <Card data-tour="payments-table" className="mojo-glass-card">
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="mt-4 text-muted-foreground">Lade Zahlungen...</p>
            </div>
          ) : error ? (
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="Fehler beim Laden"
              description="Die Zahlungen konnten nicht geladen werden. Bitte versuche es später erneut."
            />
          ) : filteredPayments.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="Noch keine Zahlungen"
              description="Sobald deine erste Zahlung eingeht, erscheint sie hier."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Anbieter</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Betrag</TableHead>
                  <TableHead>Datum</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPayments.map((payment) => (
                  <TableRow
                    key={payment.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => router.push(`/payments/${payment.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center flex-wrap gap-1">
                        <Badge variant="default">{payment.provider}</Badge>
                        {getSourceBadge(payment)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(payment.status)}>
                        {getStatusLabel(payment.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {new Intl.NumberFormat('de-DE', {
                        style: 'currency',
                        currency: payment.currency || 'EUR',
                      }).format(payment.amount)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {format(new Date(payment.created_at), 'dd. MMM yyyy', { locale: de })}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(payment.created_at), 'HH:mm', { locale: de })} Uhr
                        </span>
                      </div>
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
