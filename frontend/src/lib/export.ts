/**
 * Export Utilities
 * 
 * Exportiert Daten als CSV oder PDF für Steuerberater.
 * GoBD-konform formatiert.
 * 
 * PDF-Export: Verwendet Browser Print-Dialog mit optimiertem Print-CSS
 * CSV-Export: Direkter Download mit UTF-8 BOM für Excel
 */

import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { formatCurrency } from '@/lib/utils';

// Types
interface ExportData {
  summary: {
    total_revenue: number;
    total_count: number;
    avg_amount: number;
  };
  timeline?: Array<{
    date: string;
    revenue: number;
    count: number;
  }>;
  by_channel?: Array<{
    name?: string;
    channel?: string;
    revenue: number;
    count: number;
  }>;
}

interface ExportOptions {
  format: 'csv' | 'pdf';
  period: string;
  tenantName?: string;
}

/**
 * Formatiert Datum im deutschen Format
 */
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'dd.MM.yyyy', { locale: de });
}

/**
 * Generiert CSV-Export der Statistiken
 */
export function generateStatsCSV(data: ExportData, options: ExportOptions): string {
  const lines: string[] = [];
  const now = new Date();
  
  // Header mit Metadaten (GoBD-konform)
  lines.push('# MOJO Payments - Monatsbericht');
  lines.push(`# Exportiert am: ${formatDate(now)} um ${format(now, 'HH:mm')} Uhr`);
  lines.push(`# Zeitraum: ${options.period}`);
  if (options.tenantName) {
    lines.push(`# Unternehmen: ${options.tenantName}`);
  }
  lines.push('');
  
  // Zusammenfassung
  lines.push('=== ZUSAMMENFASSUNG ===');
  lines.push('Kennzahl;Wert');
  lines.push(`Gesamtumsatz;${formatCurrency(data.summary.total_revenue)}`);
  lines.push(`Anzahl Buchungen;${data.summary.total_count}`);
  lines.push(`Durchschnittlicher Betrag;${formatCurrency(data.summary.avg_amount)}`);
  lines.push('');
  
  // Timeline
  if (data.timeline && data.timeline.length > 0) {
    lines.push('=== TAGESÜBERSICHT ===');
    lines.push('Datum;Umsatz;Anzahl');
    
    for (const entry of data.timeline) {
      lines.push(`${formatDate(entry.date)};${formatCurrency(entry.revenue)};${entry.count}`);
    }
    lines.push('');
  }
  
  // Kanäle
  if (data.by_channel && data.by_channel.length > 0) {
    lines.push('=== NACH ZAHLUNGSWEG ===');
    lines.push('Kanal;Umsatz;Anzahl');
    
    for (const channel of data.by_channel) {
      const channelName = channel.name || channel.channel || 'Unbekannt';
      const displayName = getChannelDisplayName(channelName);
      lines.push(`${displayName};${formatCurrency(channel.revenue)};${channel.count}`);
    }
    lines.push('');
  }
  
  // Footer
  lines.push('');
  lines.push('# Ende des Berichts');
  lines.push(`# Generiert von MOJO Payments - ${now.toISOString()}`);
  
  return lines.join('\n');
}

/**
 * Gibt benutzerfreundlichen Kanalnamen zurück
 */
function getChannelDisplayName(channel: string): string {
  const names: Record<string, string> = {
    woocommerce: 'Online-Shop',
    pos: 'Vor Ort (Terminal)',
    terminal: 'Vor Ort (Terminal)',
    mobile: 'Handy-Zahlung',
    api: 'API',
    manual: 'Manuell',
  };
  return names[channel.toLowerCase()] || channel;
}

/**
 * Lädt CSV als Datei herunter
 */
export function downloadCSV(content: string, filename: string): void {
  // BOM für Excel-Kompatibilität (UTF-8)
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generiert Dateinamen für Export
 */
export function generateExportFilename(type: string, period: string): string {
  const now = new Date();
  const dateStr = format(now, 'yyyy-MM-dd');
  const periodStr = period.replace(/\s+/g, '-').toLowerCase();
  return `mojo-${type}-${periodStr}-${dateStr}.csv`;
}

/**
 * Generiert HTML für PDF-Export
 */
function generateStatsPDFHtml(data: ExportData, options: ExportOptions): string {
  const now = new Date();
  
  // Timeline-Tabelle
  const timelineRows = data.timeline?.map(entry => `
    <tr>
      <td>${formatDate(entry.date)}</td>
      <td class="number">${formatCurrency(entry.revenue)}</td>
      <td class="number">${entry.count}</td>
    </tr>
  `).join('') || '';
  
  // Kanal-Tabelle
  const channelRows = data.by_channel?.map(channel => {
    const channelName = channel.name || channel.channel || 'Unbekannt';
    return `
      <tr>
        <td>${getChannelDisplayName(channelName)}</td>
        <td class="number">${formatCurrency(channel.revenue)}</td>
        <td class="number">${channel.count}</td>
      </tr>
    `;
  }).join('') || '';

  return `
    <!DOCTYPE html>
    <html lang="de">
    <head>
      <meta charset="UTF-8">
      <title>MOJO Payments Bericht - ${options.period}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          font-size: 12px;
          line-height: 1.5;
          color: #1a1a1a;
          padding: 20mm;
        }
        .header {
          text-align: center;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 2px solid #2563eb;
        }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; }
        .subtitle { color: #666; margin-top: 5px; }
        .meta { 
          display: flex; 
          justify-content: space-between; 
          margin: 20px 0;
          padding: 15px;
          background: #f8fafc;
          border-radius: 8px;
        }
        .meta-item { text-align: center; }
        .meta-label { font-size: 10px; color: #666; text-transform: uppercase; }
        .meta-value { font-size: 14px; font-weight: 600; color: #1a1a1a; }
        
        .section { margin: 25px 0; }
        .section-title { 
          font-size: 14px; 
          font-weight: 600; 
          color: #2563eb;
          margin-bottom: 15px;
          padding-bottom: 8px;
          border-bottom: 1px solid #e2e8f0;
        }
        
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 15px;
          margin-bottom: 30px;
        }
        .summary-card {
          padding: 20px;
          background: linear-gradient(135deg, #2563eb10 0%, #2563eb05 100%);
          border: 1px solid #2563eb20;
          border-radius: 12px;
          text-align: center;
        }
        .summary-value { font-size: 20px; font-weight: bold; color: #2563eb; }
        .summary-label { font-size: 11px; color: #666; margin-top: 5px; }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          margin-top: 10px;
          font-size: 11px;
        }
        th, td { 
          padding: 10px 12px; 
          text-align: left; 
          border-bottom: 1px solid #e2e8f0;
        }
        th { 
          background: #f8fafc; 
          font-weight: 600;
          color: #475569;
          font-size: 10px;
          text-transform: uppercase;
        }
        .number { text-align: right; font-variant-numeric: tabular-nums; }
        tr:nth-child(even) { background: #f8fafc; }
        tr:hover { background: #f1f5f9; }
        
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #e2e8f0;
          font-size: 10px;
          color: #666;
          text-align: center;
        }
        .footer-note { margin-top: 10px; font-style: italic; }
        
        @media print {
          body { padding: 10mm; }
          .summary-card { break-inside: avoid; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">MOJO Payments</div>
        <div class="subtitle">Monatsbericht für Steuerberater</div>
      </div>
      
      <div class="meta">
        <div class="meta-item">
          <div class="meta-label">Zeitraum</div>
          <div class="meta-value">${options.period}</div>
        </div>
        ${options.tenantName ? `
        <div class="meta-item">
          <div class="meta-label">Unternehmen</div>
          <div class="meta-value">${options.tenantName}</div>
        </div>
        ` : ''}
        <div class="meta-item">
          <div class="meta-label">Erstellt am</div>
          <div class="meta-value">${formatDate(now)}</div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">📊 Zusammenfassung</div>
        <div class="summary-grid">
          <div class="summary-card">
            <div class="summary-value">${formatCurrency(data.summary.total_revenue)}</div>
            <div class="summary-label">Gesamtumsatz</div>
          </div>
          <div class="summary-card">
            <div class="summary-value">${data.summary.total_count}</div>
            <div class="summary-label">Buchungen</div>
          </div>
          <div class="summary-card">
            <div class="summary-value">${formatCurrency(data.summary.avg_amount)}</div>
            <div class="summary-label">Ø Betrag</div>
          </div>
        </div>
      </div>

      ${data.by_channel && data.by_channel.length > 0 ? `
      <div class="section">
        <div class="section-title">💳 Nach Zahlungsweg</div>
        <table>
          <thead>
            <tr>
              <th>Kanal</th>
              <th class="number">Umsatz</th>
              <th class="number">Anzahl</th>
            </tr>
          </thead>
          <tbody>${channelRows}</tbody>
        </table>
      </div>
      ` : ''}

      ${data.timeline && data.timeline.length > 0 ? `
      <div class="section">
        <div class="section-title">📅 Tagesübersicht</div>
        <table>
          <thead>
            <tr>
              <th>Datum</th>
              <th class="number">Umsatz</th>
              <th class="number">Buchungen</th>
            </tr>
          </thead>
          <tbody>${timelineRows}</tbody>
        </table>
      </div>
      ` : ''}

      <div class="footer">
        <div>Generiert von MOJO Payments • ${now.toISOString()}</div>
        <div class="footer-note">GoBD-konform • Alle Beträge in EUR</div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Öffnet PDF in neuem Fenster zum Drucken/Speichern
 */
function openPDFPrintDialog(html: string): void {
  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    
    // Warte auf Laden, dann Druckdialog öffnen
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
      }, 250);
    };
  }
}

/**
 * Hauptexport-Funktion
 */
export async function exportStats(
  data: ExportData,
  options: ExportOptions
): Promise<void> {
  if (options.format === 'csv') {
    const csv = generateStatsCSV(data, options);
    const filename = generateExportFilename('bericht', options.period);
    downloadCSV(csv, filename);
  } else if (options.format === 'pdf') {
    const html = generateStatsPDFHtml(data, options);
    openPDFPrintDialog(html);
  }
}

/**
 * Export-Hook für React-Komponenten
 */
export function useExport() {
  const exportData = async (
    data: ExportData,
    period: string,
    tenantName?: string
  ) => {
    await exportStats(data, {
      format: 'csv',
      period,
      tenantName,
    });
  };

  return { exportData };
}
