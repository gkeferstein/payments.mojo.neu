'use client';

/**
 * Tenant List Page
 * List of all tenants with Stripe Connect status (Platform-Admin only)
 */

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Badge, Button, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { Plus, CheckCircle, XCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface Tenant {
  id: string;
  name: string;
  stripe_connected_account_id?: string;
  platform_fee_percent: number;
  status: 'pending' | 'active' | 'restricted';
  created_at: string;
  updated_at: string;
}

export default function TenantsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Memoize is_platform_admin to avoid unnecessary re-renders
  const isPlatformAdmin = useMemo(() => user?.is_platform_admin || false, [user?.is_platform_admin]);

  // Redirect non-admins
  useEffect(() => {
    if (!authLoading && user && !isPlatformAdmin) {
      router.push('/dashboard');
    }
  }, [authLoading, user, isPlatformAdmin, router]);

  const fetchTenants = useCallback(async () => {
    if (!isPlatformAdmin) return;
    
    try {
      setLoading(true);
      const data = await api.get<Tenant[]>('tenants');
      setTenants(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching tenants:', error);
      setTenants([]);
    } finally {
      setLoading(false);
    }
  }, [isPlatformAdmin]);

  // Fetch tenants only when user becomes platform admin (avoid infinite loop)
  useEffect(() => {
    if (isPlatformAdmin) {
      let cancelled = false;
      fetchTenants().then(() => {
        if (cancelled) return;
      });
      
      return () => {
        cancelled = true;
      };
    }
  }, [isPlatformAdmin, fetchTenants]);

  const filteredTenants = tenants.filter((tenant) => {
    return (
      !search ||
      tenant.name.toLowerCase().includes(search.toLowerCase()) ||
      tenant.id.toLowerCase().includes(search.toLowerCase()) ||
      tenant.stripe_connected_account_id?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-500">Active</Badge>;
      case 'restricted':
        return <Badge variant="destructive">Restricted</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  const getStripeIcon = (tenant: Tenant) => {
    if (!tenant.stripe_connected_account_id) {
      return (
        <div className="flex items-center gap-1 text-muted-foreground">
          <XCircle className="h-4 w-4" />
          <span className="text-sm">Not Connected</span>
        </div>
      );
    }
    if (tenant.status === 'active') {
      return (
        <div className="flex items-center gap-1 text-green-600">
          <CheckCircle className="h-4 w-4" />
          <span className="text-sm">Connected</span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1 text-yellow-600">
        <AlertCircle className="h-4 w-4" />
        <span className="text-sm">Onboarding</span>
      </div>
    );
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Zugriff verweigert
            </CardTitle>
            <CardDescription>
              Du hast keine Berechtigung für den Platform Admin Bereich.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold">Tenants</h1>
          <p className="text-muted-foreground">Manage all tenants and their Stripe Connect accounts</p>
        </div>
        <Button onClick={() => router.push('/tenants/new')}>
          <Plus className="mr-2 h-4 w-4" />
          Create Tenant
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <Input
            placeholder="Search tenants by name, ID, or Stripe account..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full"
          />
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p>Loading tenants...</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Stripe Connect</TableHead>
                  <TableHead className="text-right">Platform Fee</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No tenants found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTenants.map((tenant) => (
                    <TableRow
                      key={tenant.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => router.push(`/tenants/${tenant.id}`)}
                    >
                      <TableCell className="font-medium">{tenant.name}</TableCell>
                      <TableCell>{getStatusBadge(tenant.status)}</TableCell>
                      <TableCell>{getStripeIcon(tenant)}</TableCell>
                      <TableCell className="text-right font-mono">
                        {tenant.platform_fee_percent?.toFixed(2) || '3.90'}%
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(tenant.created_at), 'dd.MM.yyyy')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
