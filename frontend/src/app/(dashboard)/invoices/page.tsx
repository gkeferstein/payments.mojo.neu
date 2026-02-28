'use client';

/**
 * Rechnungen-Seite - Optimiert für Gesundheitsprofis
 * "Deine Rechnungen – fertig für den Steuerberater"
 * 
 * Verwendet einheitliches Seiten-Template: PageHeader + FilterBar + Table
 */

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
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
  Label,
  Input,

  PageHeader,
  FilterBar,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  EmptyState,
} from '@/components/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useTenant } from '@/contexts/TenantContext';
import { useInvoices } from '@/hooks/useInvoices';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { FileText, Download, Loader2, FileDown, FileSpreadsheet, FileCode } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface Invoice {
  id: string;
  order_id: string;
  invoice_number?: string;
  type: 'standard' | 'credit_note';
  status: 'draft' | 'issued' | 'paid' | 'cancelled' | 'void';
  grand_total: number;
  currency: string;
  issued_at?: string;
  created_at: string;
}

// Status filter options
const STATUS_OPTIONS = [
  { value: 'all', label: 'Alle Status' },
  { value: 'draft', label: 'Entwurf' },
  { value: 'issued', label: 'Ausgestellt' },
  { value: 'paid', label: 'Bezahlt' },
  { value: 'cancelled', label: 'Storniert' },
];

export default function InvoicesPage() {
  const router = useRouter();
  const { isPlatformView, activeTenant } = useTenant();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingDatev, setExportingDatev] = useState(false);
  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [showDatevDialog, setShowDatevDialog] = useState(false);

  // Default date range: current month
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const [fromDate, setFromDate] = useState(firstDay.toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(lastDay.toISOString().split('T')[0]);
  const [datevFromDate, setDatevFromDate] = useState(firstDay.toISOString().split('T')[0]);
  const [datevToDate, setDatevToDate] = useState(lastDay.toISOString().split('T')[0]);

  // React Query: fetch invoices with automatic caching, deduplication, and background refetch
  const apiStatusFilter = statusFilter !== 'all' ? statusFilter : undefined;
  const { data: invoices = [], isLoading: loading } = useInvoices(apiStatusFilter);

  // Filter invoices by search
  const filteredInvoices = useMemo(() => {
    if (!search) return invoices;
    const searchLower = search.toLowerCase();
    return invoices.filter(invoice => 
      invoice.invoice_number?.toLowerCase().includes(searchLower) ||
      invoice.id.toLowerCase().includes(searchLower)
    );
  }, [invoices, search]);

  const getStatusBadgeVariant = (status: string): 'default' | 'secondary' | 'destructive' => {
    switch (status) {
      case 'paid':
        return 'default';
      case 'issued':
      case 'draft':
        return 'secondary';
      case 'cancelled':
      case 'void':
        return 'destructive';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      draft: 'Entwurf',
      issued: 'Ausgestellt',
      paid: 'Bezahlt',
      cancelled: 'Storniert',
      void: 'Ungültig',
    };
    return labels[status] || status;
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const params = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const blob = await api.getBlob(`invoices/export${params}`);
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rechnungen_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export fehlgeschlagen:', error);
      alert('Export fehlgeschlagen – bitte versuche es erneut');
    } finally {
      setExporting(false);
    }
  };

  const handleExportAllPdf = async () => {
    if (!fromDate || !toDate) return;

    try {
      setExportingPdf(true);
      const blob = await api.getBlob(`invoices/export-pdf?from_date=${fromDate}&to_date=${toDate}`);
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rechnungen_${fromDate}_bis_${toDate}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      setShowPdfDialog(false);
    } catch (error) {
      console.error('PDF-Export fehlgeschlagen:', error);
      alert('Export fehlgeschlagen – bitte versuche es erneut');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportDatev = async () => {
    if (!datevFromDate || !datevToDate) return;

    if (!activeTenant || activeTenant.type === 'platform') {
      alert('Bitte wähle einen Mandanten aus, um den DATEV Export zu verwenden.');
      return;
    }

    try {
      setExportingDatev(true);
      const tenantId = activeTenant.id;
      const blob = await api.getBlob(`invoices/export/datev?from_date=${datevFromDate}&to_date=${datevToDate}&tenant_id=${tenantId}`);
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `datev_export_${datevFromDate}_${datevToDate}.xml`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      setShowDatevDialog(false);
    } catch (error) {
      console.error('DATEV Export fehlgeschlagen:', error);
      alert('DATEV Export fehlgeschlagen – bitte versuche es erneut');
    } finally {
      setExportingDatev(false);
    }
  };

  const isExporting = exporting || exportingPdf || exportingDatev;
  const hasInvoices = filteredInvoices.length > 0;

  // Description based on context
  const description = isPlatformView 
    ? 'Alle Rechnungen (Platform-Ansicht)'
    : activeTenant 
      ? `Rechnungen von ${activeTenant.name}`
      : 'Alle Rechnungen – fertig für den Steuerberater';

  return (
    <div className="flex flex-col gap-6">
      {/* PageHeader */}
      <PageHeader
        data-tour="invoices-header"
        title="Rechnungen"
        description={description}
        badge={invoices.length > 0 ? invoices.length : undefined}
        actions={
          <div className="flex items-center gap-2">
            {!isPlatformView && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => { /* Tour temporarily disabled */ }}
                className="border-primary/50 text-primary hover:bg-primary/10 hover:border-primary transition-all duration-200"
              >
                <span className="mr-2">🎯</span>
                Tour starten
              </Button>
            )}
            {invoices.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button disabled={isExporting}>
                    {isExporting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="mr-2 h-4 w-4" />
                    )}
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleExport}>
                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                    CSV für Excel
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowPdfDialog(true)}>
                    <FileDown className="mr-2 h-4 w-4" />
                    PDF Sammlung
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowDatevDialog(true)}>
                    <FileCode className="mr-2 h-4 w-4" />
                    DATEV Export
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        }
      />

      {/* FilterBar */}
      <FilterBar
        searchPlaceholder="Rechnungen suchen..."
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

      {/* PDF Export Dialog */}
      <Dialog open={showPdfDialog} onOpenChange={setShowPdfDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechnungen als PDF exportieren</DialogTitle>
            <DialogDescription>
              Wähle einen Zeitraum – alle Rechnungen werden in einer PDF zusammengefasst. 
              Perfekt für deinen Steuerberater!
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="from_date" className="text-right">Von</Label>
              <Input
                id="from_date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="to_date" className="text-right">Bis</Label>
              <Input
                id="to_date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="col-span-3"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPdfDialog(false)}>
              Abbrechen
            </Button>
            <Button onClick={handleExportAllPdf} disabled={exportingPdf || !fromDate || !toDate}>
              {exportingPdf ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="mr-2 h-4 w-4" />
              )}
              PDF erstellen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DATEV Export Dialog */}
      <Dialog open={showDatevDialog} onOpenChange={setShowDatevDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>DATEV Export</DialogTitle>
            <DialogDescription>
              Exportiere alle Rechnungen im DATEV XML-Format für deinen Steuerberater. 
              Wähle einen Zeitraum aus.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="datev_from_date" className="text-right">Von</Label>
              <Input
                id="datev_from_date"
                type="date"
                value={datevFromDate}
                onChange={(e) => setDatevFromDate(e.target.value)}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="datev_to_date" className="text-right">Bis</Label>
              <Input
                id="datev_to_date"
                type="date"
                value={datevToDate}
                onChange={(e) => setDatevToDate(e.target.value)}
                className="col-span-3"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDatevDialog(false)}>
              Abbrechen
            </Button>
            <Button onClick={handleExportDatev} disabled={exportingDatev || !datevFromDate || !datevToDate}>
              {exportingDatev ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileCode className="mr-2 h-4 w-4" />
              )}
              DATEV Export erstellen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invoices Table */}
      <Card data-tour="invoices-table" className="mojo-glass-card">
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="mt-4 text-muted-foreground">Lade Rechnungen...</p>
            </div>
          ) : !hasInvoices ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="Noch keine Rechnungen"
              description="Rechnungen werden automatisch erstellt, sobald Buchungen eingehen. Du musst nichts tun – wir kümmern uns darum."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rechnungsnummer</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Betrag</TableHead>
                  <TableHead>Datum</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.map((invoice) => (
                  <TableRow 
                    key={invoice.id} 
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => router.push(`/invoices/${invoice.id}`)}
                  >
                    <TableCell className="font-mono">
                      {invoice.invoice_number || <span className="text-muted-foreground">Entwurf</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={invoice.type === 'credit_note' ? 'destructive' : 'default'}>
                        {invoice.type === 'credit_note' ? 'Gutschrift' : 'Rechnung'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(invoice.status)}>
                        {getStatusLabel(invoice.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(invoice.grand_total, invoice.currency)}
                    </TableCell>
                    <TableCell>
                      {format(
                        new Date(invoice.issued_at || invoice.created_at), 
                        'dd. MMM yyyy', 
                        { locale: de }
                      )}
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
