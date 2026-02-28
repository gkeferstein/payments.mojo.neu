/**
 * Stats Service
 * Business logic for statistics and analytics
 * 
 * SIMPLE LOGIC:
 * - Only shows completed orders (status = 'completed')
 * - Filters by tenant_id for multi-tenancy
 * - Filters by date range
 * - Optional: filter by channel (source)
 */

import { db } from '../../../infrastructure/database';
import { cache } from '../../../infrastructure/cache';

export interface StatsQueryParams {
  from_date?: string;
  to_date?: string;
  group_by?: 'day' | 'week' | 'month';
  channels?: string[];
  tenant_id?: string;
}

export interface TimelineDataPoint {
  date: string;
  revenue: number;
  count: number;
}

export interface GroupedDataPoint {
  name: string;
  revenue: number;
  count: number;
}

export interface StatusDataPoint {
  status: string;
  count: number;
}

export interface ComparisonData {
  revenue: number;
  count: number;
  avg_amount: number;
  change_percentage: number;
}

export interface PaymentStats {
  summary: {
    total_revenue: number;
    total_count: number;
    avg_amount: number;
    success_rate: number;
  };
  comparison?: ComparisonData; // Vergleich mit Vorperiode
  timeline: TimelineDataPoint[];
  timeline_previous?: TimelineDataPoint[]; // Vorperiode für Vergleich
  by_provider: GroupedDataPoint[];
  by_channel: GroupedDataPoint[];
  by_status: StatusDataPoint[];
  by_weekday?: GroupedDataPoint[]; // Wochentag-Analyse
}

export interface OrderStats {
  summary: {
    total_revenue: number;
    total_count: number;
    avg_order_value: number;
  };
  timeline: TimelineDataPoint[];
  by_channel: GroupedDataPoint[];
  by_status: StatusDataPoint[];
}

export interface OverviewStats {
  orders: OrderStats;
  payments: PaymentStats;
}

export interface InvoiceStats {
  funnel: {
    stage: string;
    count: number;
    percentage: number;
  }[];
  total: number;
}

export interface DashboardStats {
  totalOrders: number;
  totalPayments: number;
  totalRevenue: number;
  todayRevenue: number;
  todayOrders: number;
}

export class StatsService {
  /**
   * Build base query for orders
   * Simple filters: tenant, status=completed, date range, channels
   */
  private buildBaseQuery(params: StatsQueryParams) {
    const { from_date, to_date, channels, tenant_id } = params;
    
    let query = db('orders').whereIn('status', ['paid', 'completed']);
    
    if (tenant_id) {
      query = query.where('tenant_id', tenant_id);
    }
    
    if (from_date) {
      query = query.where('created_at', '>=', new Date(from_date));
    }
    
    if (to_date) {
      query = query.where('created_at', '<=', new Date(to_date));
    }
    
    if (channels && channels.length > 0) {
      query = query.whereIn('source', channels);
    }
    
    return query;
  }

  /**
   * Get payment statistics
   * Simple: Only completed orders for the tenant
   * Uses cache to reduce database load (TTL: 1 minute)
   */
  async getPaymentStats(params: StatsQueryParams): Promise<PaymentStats> {
    const { group_by = 'day' } = params;

    // Create cache key from params
    const cacheKey = `stats:payment:${JSON.stringify(params)}`;
    
    // Try cache first (TTL: 1 minute for stats)
    const cached = await cache.get<PaymentStats>(cacheKey);
    if (cached) {
      return cached;
    }

    const baseQuery = this.buildBaseQuery(params);

    // Summary aggregation
    const summaryResult = await baseQuery
      .clone()
      .select(
        db.raw('COALESCE(SUM(grand_total::numeric), 0) as total_revenue'),
        db.raw('COUNT(*)::int as total_count'),
        db.raw('COALESCE(AVG(grand_total::numeric), 0) as avg_amount')
      )
      .first();

    // Edge case: Handle null/undefined safely
    const totalRevenue = Math.max(0, parseFloat(summaryResult?.total_revenue || '0') || 0);
    const totalCount = Math.max(0, summaryResult?.total_count || 0);
    const avgAmount = totalCount > 0 
      ? Math.max(0, parseFloat(summaryResult?.avg_amount || '0') || 0)
      : 0;
    const successRate = 100; // Only completed orders

    // Generate timeline
    const timeline = await this.generateTimelineSQL(baseQuery.clone(), group_by);

    // Calculate comparison with previous period
    let comparison: ComparisonData | undefined;
    let timelinePrevious: TimelineDataPoint[] | undefined;
    
    if (params.from_date && params.to_date) {
      const fromDate = new Date(params.from_date);
      const toDate = new Date(params.to_date);
      const periodLength = toDate.getTime() - fromDate.getTime();
      
      const prevToDate = new Date(fromDate.getTime() - 1);
      const prevFromDate = new Date(prevToDate.getTime() - periodLength);
      
      const prevParams = {
        ...params,
        from_date: prevFromDate.toISOString(),
        to_date: prevToDate.toISOString(),
      };
      
      const prevQuery = this.buildBaseQuery(prevParams);
      
      const prevSummaryResult = await prevQuery
        .clone()
        .select(
          db.raw('COALESCE(SUM(grand_total::numeric), 0) as total_revenue'),
          db.raw('COUNT(*)::int as total_count'),
          db.raw('COALESCE(AVG(grand_total::numeric), 0) as avg_amount')
        )
        .first();
      
      // Edge case: Handle null/undefined and prevent division by zero
      const prevRevenue = Math.max(0, parseFloat(prevSummaryResult?.total_revenue || '0') || 0);
      const prevCount = Math.max(0, prevSummaryResult?.total_count || 0);
      const prevAvgAmount = prevCount > 0
        ? Math.max(0, parseFloat(prevSummaryResult?.avg_amount || '0') || 0)
        : 0;
      
      // Calculate percentage change safely
      const revenueChange = prevRevenue > 0 
        ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 
        : (totalRevenue > 0 ? 100 : 0); // If no previous data but current exists, show 100% growth
      
      comparison = {
        revenue: Math.round(prevRevenue * 100) / 100,
        count: prevCount,
        avg_amount: Math.round(prevAvgAmount * 100) / 100,
        change_percentage: Math.round(revenueChange * 10) / 10,
      };
      
      timelinePrevious = await this.generateTimelineSQL(prevQuery.clone(), group_by);
    }

    // Group by channel using SQL aggregation
    const byChannel = await this.groupByFieldSQL(baseQuery.clone(), 'source');

    // Group by status using SQL aggregation
    const byStatus = await this.groupByStatusSQL(baseQuery.clone());

    // Group by weekday for heatmap analysis
    const byWeekday = await this.groupByWeekdaySQL(baseQuery.clone());

    // For providers, only use real data - remove mock data
    const ordersForProviders = await baseQuery
      .clone()
      .select('grand_total', 'metadata', 'status')
      .limit(10000); // Safety limit
    const byProvider = this.getProviderStats(ordersForProviders);

    const result: PaymentStats = {
      summary: {
        total_revenue: Math.round(totalRevenue * 100) / 100,
        total_count: totalCount,
        avg_amount: Math.round(avgAmount * 100) / 100,
        success_rate: Math.round(successRate * 10) / 10,
      },
      comparison,
      timeline,
      timeline_previous: timelinePrevious,
      by_provider: byProvider,
      by_channel: byChannel,
      by_status: byStatus,
      by_weekday: byWeekday,
    };

    // Cache result (TTL: 1 minute for stats) with tenant tags
    if (params.tenant_id) {
      await cache.set(
        cacheKey,
        result,
        60 * 1000,
        [`tenant:${params.tenant_id}`, `tenant:${params.tenant_id}:stats`]
      );
    } else {
      await cache.set(cacheKey, result, 60 * 1000);
    }

    return result;
  }

  /**
   * Get order statistics
   * Simple: Only completed orders for the tenant
   * Uses cache to reduce database load (TTL: 1 minute)
   */
  async getOrderStats(params: StatsQueryParams): Promise<OrderStats> {
    const { group_by = 'day' } = params;

    // Create cache key from params
    const cacheKey = `stats:order:${JSON.stringify(params)}`;
    
    // Try cache first (TTL: 1 minute for stats)
    const cached = await cache.get<OrderStats>(cacheKey);
    if (cached) {
      return cached;
    }

    const baseQuery = this.buildBaseQuery(params);

    // Summary aggregation
    const summaryResult = await baseQuery
      .clone()
      .select(
        db.raw('COALESCE(SUM(grand_total::numeric), 0) as total_revenue'),
        db.raw('COUNT(*)::int as total_count'),
        db.raw('COALESCE(AVG(grand_total::numeric), 0) as avg_order_value')
      )
      .first();

    const totalRevenue = parseFloat(summaryResult?.total_revenue || '0');
    const totalCount = summaryResult?.total_count || 0;
    const avgOrderValue = parseFloat(summaryResult?.avg_order_value || '0');

    const timeline = await this.generateTimelineSQL(baseQuery.clone(), group_by);
    const byChannel = await this.groupByFieldSQL(baseQuery.clone(), 'source');
    const byStatus = await this.groupByStatusSQL(baseQuery.clone());

    const result: OrderStats = {
      summary: {
        total_revenue: Math.round(totalRevenue * 100) / 100,
        total_count: totalCount,
        avg_order_value: Math.round(avgOrderValue * 100) / 100,
      },
      timeline,
      by_channel: byChannel,
      by_status: byStatus,
    };

    // Cache result (TTL: 1 minute for stats) with tenant tags
    if (params.tenant_id) {
      await cache.set(
        cacheKey,
        result,
        60 * 1000,
        [`tenant:${params.tenant_id}`, `tenant:${params.tenant_id}:stats`]
      );
    } else {
      await cache.set(cacheKey, result, 60 * 1000);
    }

    return result;
  }

  /**
   * Get combined overview statistics
   */
  async getOverviewStats(params: StatsQueryParams): Promise<OverviewStats> {
    const [orders, payments] = await Promise.all([
      this.getOrderStats(params),
      this.getPaymentStats(params),
    ]);

    return {
      orders,
      payments,
    };
  }

  /**
   * Get dashboard statistics (optimized for dashboard page)
   * PERFORMANCE: Single optimized query instead of loading all orders/payments
   * Returns only the stats needed for dashboard cards
   */
  async getDashboardStats(params: StatsQueryParams): Promise<DashboardStats> {
    const { tenant_id } = params;
    
    // Create cache key
    const cacheKey = `stats:dashboard:${tenant_id || 'all'}`;
    
    // Try cache first (TTL: 1 minute)
    const cached = await cache.get<DashboardStats>(cacheKey);
    if (cached) {
      return cached;
    }

    // Build base query for all orders (not just completed)
    let ordersQuery = db('orders');
    if (tenant_id) {
      ordersQuery = ordersQuery.where('tenant_id', tenant_id);
    }

    // Build base query for payments
    let paymentsQuery = db('payments');
    if (tenant_id) {
      paymentsQuery = paymentsQuery.where('tenant_id', tenant_id);
    }

    // Get today's date at midnight
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Parallel queries for better performance
    const [totalOrdersResult, totalPaymentsResult, todayOrdersResult, todayPaymentsResult] = await Promise.all([
      // Total orders count
      ordersQuery.clone().count('* as count').first(),
      
      // Total payments count and revenue (only succeeded)
      paymentsQuery.clone()
        .where('status', 'succeeded')
        .select(
          db.raw('COUNT(*)::int as count'),
          db.raw('COALESCE(SUM(amount::numeric), 0) as total_revenue')
        )
        .first(),
      
      // Today's orders count
      ordersQuery.clone()
        .where('created_at', '>=', today)
        .count('* as count')
        .first(),
      
      // Today's payments revenue (only succeeded)
      paymentsQuery.clone()
        .where('status', 'succeeded')
        .where('created_at', '>=', today)
        .select(db.raw('COALESCE(SUM(amount::numeric), 0) as total_revenue'))
        .first(),
    ]);

    const stats: DashboardStats = {
      totalOrders: parseInt(String(totalOrdersResult?.count || '0'), 10) || 0,
      totalPayments: parseInt(String(totalPaymentsResult?.count || '0'), 10) || 0,
      totalRevenue: parseFloat(String(totalPaymentsResult?.total_revenue || '0')) || 0,
      todayRevenue: parseFloat(String(todayPaymentsResult?.total_revenue || '0')) || 0,
      todayOrders: parseInt(String(todayOrdersResult?.count || '0'), 10) || 0,
    };

    // Cache for 1 minute with tenant tags for invalidation
    if (tenant_id) {
      await cache.set(
        cacheKey,
        stats,
        60 * 1000,
        [`tenant:${tenant_id}`, `tenant:${tenant_id}:stats`]
      );
    } else {
      await cache.set(cacheKey, stats, 60 * 1000);
    }

    return stats;
  }

  /**
   * Get invoice statistics for funnel diagram
   * Returns counts for Draft → Issued → Paid flow
   */
  async getInvoiceStats(params: StatsQueryParams): Promise<InvoiceStats> {
    const { from_date, to_date, tenant_id } = params;

    // Build base query for invoices
    let baseQuery = db('invoices').where('type', 'standard'); // Only standard invoices, not credit notes

    // Apply date filters
    if (from_date) {
      baseQuery = baseQuery.where('created_at', '>=', new Date(from_date));
    }
    if (to_date) {
      baseQuery = baseQuery.where('created_at', '<=', new Date(to_date));
    }

    // Apply tenant filter
    if (tenant_id) {
      baseQuery = baseQuery.where('tenant_id', tenant_id);
    }

    // Get counts by status using SQL aggregation
    const statusCounts = await baseQuery
      .clone()
      .select('status')
      .select(db.raw('COUNT(*)::int as count'))
      .groupBy('status');

    // Create a map of status to count
    const statusMap: Record<string, number> = {};
    statusCounts.forEach((row: any) => {
      statusMap[row.status] = row.count;
    });

    // Define funnel stages: Draft → Issued → Paid
    const draftCount = statusMap['draft'] || 0;
    const issuedCount = statusMap['issued'] || 0;
    const paidCount = statusMap['paid'] || 0;

    // Calculate total (all invoices in the funnel)
    const total = draftCount + issuedCount + paidCount;

    // Build funnel data with percentages
    const funnel = [
      {
        stage: 'Draft',
        count: draftCount,
        percentage: total > 0 ? Math.round((draftCount / total) * 100) : 0,
      },
      {
        stage: 'Issued',
        count: issuedCount,
        percentage: total > 0 ? Math.round((issuedCount / total) * 100) : 0,
      },
      {
        stage: 'Paid',
        count: paidCount,
        percentage: total > 0 ? Math.round((paidCount / total) * 100) : 0,
      },
    ];

    return {
      funnel,
      total,
    };
  }

  /**
   * Generate timeline data grouped by day/week/month using SQL aggregation
   * Much more efficient than loading all rows into memory
   */
  private async generateTimelineSQL(
    query: any,
    groupBy: 'day' | 'week' | 'month'
  ): Promise<TimelineDataPoint[]> {
    let dateTrunc: string;
    switch (groupBy) {
      case 'week':
        dateTrunc = 'week';
        break;
      case 'month':
        dateTrunc = 'month';
        break;
      default: // day
        dateTrunc = 'day';
    }

    const results = await query
      .select(
        db.raw(`DATE_TRUNC('${dateTrunc}', created_at)::date as date`),
        db.raw('COALESCE(SUM(grand_total::numeric), 0) as revenue'),
        db.raw('COUNT(*)::int as count')
      )
      .groupBy(db.raw(`DATE_TRUNC('${dateTrunc}', created_at)`))
      .orderBy('date', 'asc');

    return results.map((row: any) => ({
      date: row.date.toISOString().split('T')[0],
      revenue: Math.round(parseFloat(row.revenue) * 100) / 100,
      count: row.count,
    }));
  }


  /**
   * Group orders by a specific field using SQL aggregation
   */
  private async groupByFieldSQL(query: any, field: string): Promise<GroupedDataPoint[]> {
    const results = await query
      .select(field)
      .select(
        db.raw('COALESCE(SUM(grand_total::numeric), 0) as revenue'),
        db.raw('COUNT(*)::int as count')
      )
      .groupBy(field)
      .orderBy('revenue', 'desc');

    return results.map((row: any) => ({
      name: row[field] || 'unknown',
      revenue: Math.round(parseFloat(row.revenue) * 100) / 100,
      count: row.count,
    }));
  }


  /**
   * Group orders by status using SQL aggregation
   */
  private async groupByStatusSQL(query: any): Promise<StatusDataPoint[]> {
    const results = await query
      .select('status')
      .select(db.raw('COUNT(*)::int as count'))
      .groupBy('status')
      .orderBy('count', 'desc');

    return results.map((row: any) => ({
      status: row.status || 'unknown',
      count: row.count,
    }));
  }


  /**
   * Group orders by weekday for heatmap analysis
   */
  private async groupByWeekdaySQL(query: any): Promise<GroupedDataPoint[]> {
    const results = await query
      .select(
        db.raw("EXTRACT(DOW FROM created_at)::int as weekday"),
        db.raw('COALESCE(SUM(grand_total::numeric), 0) as revenue'),
        db.raw('COUNT(*)::int as count')
      )
      .groupBy(db.raw("EXTRACT(DOW FROM created_at)"))
      .orderBy('weekday', 'asc');

    const weekdayNames = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

    return results.map((row: any) => ({
      name: weekdayNames[row.weekday] || `Wochentag ${row.weekday}`,
      revenue: Math.round(parseFloat(row.revenue) * 100) / 100,
      count: row.count,
    }));
  }

  /**
   * Get provider statistics from order metadata
   * Only returns real data - no mock data
   */
  private getProviderStats(orders: any[]): GroupedDataPoint[] {
    if (orders.length === 0) {
      return [];
    }

    // Check if orders have payment provider info in metadata
    const grouped: Record<string, { revenue: number; count: number }> = {};

    orders.forEach((order) => {
      let provider = 'unknown';

      // Try to get provider from metadata
      const metadata =
        typeof order.metadata === 'string'
          ? JSON.parse(order.metadata || '{}')
          : order.metadata || {};

      if (metadata.payment_provider) {
        provider = metadata.payment_provider;
      } else if (metadata.provider) {
        provider = metadata.provider;
      }

      if (!grouped[provider]) {
        grouped[provider] = { revenue: 0, count: 0 };
      }
      grouped[provider].revenue += parseFloat(order.grand_total || 0);
      grouped[provider].count += 1;
    });

    // Only return real data - filter out 'unknown' if it's the only entry and count is 0
    const entries = Object.entries(grouped)
      .filter(([name, data]) => name !== 'unknown' || data.count > 0)
      .map(([name, data]) => ({
        name,
        revenue: Math.round(data.revenue * 100) / 100,
        count: data.count,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // Only return if we have meaningful data
    return entries;
  }
}

export const statsService = new StatsService();
