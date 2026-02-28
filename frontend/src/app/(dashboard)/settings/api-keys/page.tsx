'use client';

/**
 * API Keys Page
 * Manage API keys (rollenbasierend)
 */

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { useRouter } from 'next/navigation';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

interface ApiKey {
  id: string;
  name: string;
  description?: string;
  key_prefix: string;
  channel?: string;
  role: 'platform_admin' | 'tenant_admin';
  tenant_id?: string;
  is_active: boolean;
  expires_at?: string;
  usage_count: number;
  last_used_at?: string;
  created_at: string;
}

interface CreateApiKeyResult {
  id: string;
  api_key: string;
  key_prefix: string;
  name: string;
  role: 'platform_admin' | 'tenant_admin';
  tenant_id?: string;
  created_at: string;
}

const createApiKeySchema = z.object({
  name: z.string().min(1, 'Name ist erforderlich'),
  description: z.string().optional(),
  channel: z.string().optional(),
  role: z.enum(['platform_admin', 'tenant_admin']),
});

type CreateApiKeyForm = z.infer<typeof createApiKeySchema>;

export default function ApiKeysPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newKey, setNewKey] = useState<CreateApiKeyResult | null>(null);

  // Redirect non-admins (API Keys page is in Administration section, so only Platform Admins)
  useEffect(() => {
    if (!authLoading && user && !user.is_platform_admin) {
      router.push('/dashboard');
    }
  }, [authLoading, user, router]);

  const form = useForm<CreateApiKeyForm>({
    resolver: zodResolver(createApiKeySchema),
    defaultValues: {
      name: '',
      description: '',
      channel: '',
      role: user?.is_platform_admin ? 'platform_admin' : 'tenant_admin',
    },
  });

  const fetchApiKeys = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      
      // Filter by tenant_id if user is tenant admin
      if (user && !user.is_platform_admin && user.tenant_id) {
        params.tenant_id = user.tenant_id;
      }

      const data = await api.get<ApiKey[]>('api-keys', { params });
      setApiKeys(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching API keys:', error);
      setApiKeys([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  const handleCreate = async (data: CreateApiKeyForm) => {
    try {
      const createData: {
        name: string;
        description?: string;
        channel?: string;
        role: 'platform_admin' | 'tenant_admin';
        tenant_id?: string;
      } = {
        name: data.name,
        description: data.description || undefined,
        channel: data.channel || undefined,
        role: data.role,
      };

      // Only platform admin can set tenant_id
      if (user && !user.is_platform_admin) {
        // Tenant admin can only create tenant_admin keys for their tenant
        createData.tenant_id = user.tenant_id ?? undefined;
        createData.role = 'tenant_admin';
      }

      const result = await api.post<CreateApiKeyResult>('api-keys', createData);
      setNewKey(result);
      setShowCreateModal(false);
      setShowKeyModal(true);
      form.reset();
      fetchApiKeys();
    } catch (error: unknown) {
      console.error('Error creating API key:', error);
      alert((error as Error).message || 'Fehler beim Erstellen des API-Schlüssels');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Möchtest du diesen API-Schlüssel wirklich löschen?')) return;
    try {
      await api.delete(`api-keys/${id}`);
      fetchApiKeys();
    } catch (error: unknown) {
      console.error('Error deleting API key:', error);
      alert((error as Error).message || 'Fehler beim Löschen des API-Schlüssels');
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      alert('In Zwischenablage kopiert!');
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold">API-Schlüssel</h1>
          <p className="text-muted-foreground">
            {user?.is_platform_admin
              ? 'Verwalte alle API-Schlüssel'
              : 'Verwalte deine API-Schlüssel'}
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="mr-2 h-4 w-4" />
          API-Schlüssel erstellen
        </Button>
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p>API-Schlüssel werden geladen...</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Schlüssel-Präfix</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verwendung</TableHead>
                  <TableHead>Erstellt</TableHead>
                  <TableHead>Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiKeys.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      Keine API-Schlüssel gefunden
                    </TableCell>
                  </TableRow>
                ) : (
                  apiKeys.map((apiKey) => (
                    <TableRow key={apiKey.id}>
                      <TableCell className="font-medium">{apiKey.name}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {apiKey.key_prefix}...
                      </TableCell>
                      <TableCell>
                        <Badge variant={apiKey.role === 'platform_admin' ? 'default' : 'secondary'}>
                          {apiKey.role === 'platform_admin' ? 'Platform Admin' : 'Tenant Admin'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={apiKey.is_active ? 'default' : 'destructive'}>
                          {apiKey.is_active ? 'Aktiv' : 'Inaktiv'}
                        </Badge>
                      </TableCell>
                      <TableCell>{apiKey.usage_count}</TableCell>
                      <TableCell className="text-sm">
                        {format(new Date(apiKey.created_at), 'dd.MM.yyyy')}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(apiKey.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API-Schlüssel erstellen</DialogTitle>
            <DialogDescription>
              Erstelle einen neuen API-Schlüssel zur Authentifizierung
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleCreate)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Mein API-Schlüssel" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Beschreibung</FormLabel>
                    <FormControl>
                      <Input placeholder="Optionale Beschreibung" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {user?.is_platform_admin && (
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rolle</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Rolle auswählen" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="platform_admin">Platform Admin</SelectItem>
                          <SelectItem value="tenant_admin">Tenant Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setShowCreateModal(false);
                    form.reset();
                  }}
                >
                  Abbrechen
                </Button>
                <Button type="submit">Erstellen</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showKeyModal} onOpenChange={setShowKeyModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API-Schlüssel erstellt</DialogTitle>
            <DialogDescription>
              Dein API-Schlüssel wurde erstellt. Bitte kopiere ihn jetzt - du wirst ihn nicht erneut sehen können!
            </DialogDescription>
          </DialogHeader>
          {newKey && (
            <div className="space-y-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <code className="flex-1 text-sm break-all">{newKey.api_key}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(newKey.api_key)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Button
                onClick={() => {
                  setShowKeyModal(false);
                  setNewKey(null);
                }}
                className="w-full"
              >
                Ich habe den Schlüssel kopiert
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
