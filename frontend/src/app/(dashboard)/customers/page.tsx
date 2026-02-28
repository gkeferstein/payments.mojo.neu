'use client';

/**
 * Kunden-Seite
 * Übersicht aller Kunden eines Tenants
 * 
 * REFACTORED: Nutzt React Query (useCustomers) statt useState + useEffect
 */

import { useState, useEffect } from 'react';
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
  PageHeader,
  FilterBar,
  EmptyState,
} from '@/components/ui';
import { useCustomers } from '@/hooks/useCustomers';
import { useTenant } from '@/contexts/TenantContext';
import { Customer } from '@/types';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { Users, Mail, Phone, Building2, MapPin } from 'lucide-react';

export default function CustomersPage() {
  const { activeTenant, isPlatformView } = useTenant();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // React Query Hook - Caching, Deduplication, alles automatisch
  const { data: customers = [], isLoading } = useCustomers(debouncedSearch);

  // Format customer display name
  const getCustomerName = (customer: Customer): string => {
    if (customer.first_name || customer.last_name) {
      return [customer.first_name, customer.last_name].filter(Boolean).join(' ');
    }
    if (customer.name) {
      return customer.name;
    }
    return customer.email;
  };

  // Format address
  const getCustomerLocation = (customer: Customer): string | null => {
    const parts = [customer.city, customer.country].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  };

  // Description based on context
  const description = isPlatformView 
    ? 'Alle Kunden (Platform-Ansicht)'
    : activeTenant 
      ? `Kunden von ${activeTenant.name}`
      : 'Alle deine Kunden auf einen Blick';

  return (
    <div className="flex flex-col gap-6">
      {/* PageHeader */}
      <PageHeader
        title="Kunden"
        description={description}
        badge={customers.length > 0 ? customers.length : undefined}
      />

      {/* FilterBar */}
      <FilterBar
        searchPlaceholder="Kunden suchen (Name, E-Mail, Firma)..."
        searchValue={search}
        onSearchChange={setSearch}
        showChips={false}
      />

      {/* Table */}
      <Card className="mojo-glass-card">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-12">
              <div className="inline-block">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="mt-4 text-muted-foreground">Lade Kunden...</p>
            </div>
          ) : customers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="Noch keine Kunden"
              description="Kunden werden automatisch erstellt, wenn Bestellungen eingehen. Du kannst auch manuell Kunden hinzufügen."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kunde</TableHead>
                  <TableHead>Kontakt</TableHead>
                  <TableHead>Standort</TableHead>
                  <TableHead>Angelegt am</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow
                    key={customer.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => router.push(`/customers/${customer.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-sm font-medium text-primary">
                            {(customer.first_name?.[0] || customer.email[0]).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium">{getCustomerName(customer)}</span>
                          {customer.company && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Building2 className="h-3 w-3" />
                              {customer.company}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm flex items-center gap-1">
                          <Mail className="h-3 w-3 text-muted-foreground" />
                          {customer.email}
                        </span>
                        {customer.phone && (
                          <span className="text-sm flex items-center gap-1 text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {customer.phone}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {getCustomerLocation(customer) ? (
                        <span className="text-sm flex items-center gap-1 text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {getCustomerLocation(customer)}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">–</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {format(new Date(customer.created_at), 'dd.MM.yyyy', { locale: de })}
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
