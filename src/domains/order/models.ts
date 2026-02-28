/**
 * Order Domain Models
 * KISS: Alle Order-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum OrderStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  PAID = 'paid',
  PROCESSING = 'processing',
  ON_HOLD = 'on-hold',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
  DISPUTED = 'disputed',
  FAILED = 'failed',
}

// ============================================================================
// STATUS TRANSITIONS
// ============================================================================

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.PAID, OrderStatus.CANCELLED, OrderStatus.FAILED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PAID, OrderStatus.CANCELLED, OrderStatus.FAILED],
  [OrderStatus.PAID]: [OrderStatus.PROCESSING, OrderStatus.REFUNDED, OrderStatus.DISPUTED, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.ON_HOLD, OrderStatus.DISPUTED, OrderStatus.CANCELLED],
  [OrderStatus.ON_HOLD]: [OrderStatus.PROCESSING, OrderStatus.DISPUTED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED, OrderStatus.DISPUTED, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERED]: [OrderStatus.COMPLETED, OrderStatus.REFUNDED, OrderStatus.DISPUTED],
  [OrderStatus.COMPLETED]: [OrderStatus.REFUNDED, OrderStatus.DISPUTED],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REFUNDED]: [],
  [OrderStatus.DISPUTED]: [OrderStatus.REFUNDED, OrderStatus.PAID], // Can be resolved back to paid or refunded
  [OrderStatus.FAILED]: [OrderStatus.PENDING],
};

export function isValidOrderStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// ============================================================================
// ORDER INTERFACES
// ============================================================================

export interface OrderTotals {
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
}

export interface Order {
  id: string;
  customer_id?: string;
  tenant_id?: string;
  source: string;
  source_order_id: string;
  status: OrderStatus;
  currency: string;
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  totals: OrderTotals;
  metadata: Record<string, any>;
  affiliate_account_id?: string | null;
  is_readonly?: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

export interface CreateOrderInput {
  customer_id?: string;
  tenant_id?: string;
  source: string;
  source_order_id: string;
  status?: string;
  currency?: string;
  items: CreateOrderItemInput[];
  subtotal?: number;
  tax_total?: number;
  shipping_total?: number;
  discount_total?: number;
  grand_total?: number;
  metadata?: Record<string, any>;
  affiliate_account_id?: string | null;
  is_readonly?: boolean;
  skip_invoice?: boolean;
}

export interface UpdateOrderInput {
  subtotal?: number;
  tax_total?: number;
  shipping_total?: number;
  discount_total?: number;
  grand_total?: number;
  status?: OrderStatus;
  metadata?: Record<string, any>;
}

// ============================================================================
// ORDER ITEM INTERFACES
// ============================================================================

export interface OrderItem {
  id: string;
  order_id: string;
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  tax_rate: number;
  tax_amount: number;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface CreateOrderItemInput {
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  tax_rate?: number;
  metadata?: Record<string, any>;
}

// ============================================================================
// STATUS HISTORY
// ============================================================================

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  old_status?: OrderStatus;
  new_status: OrderStatus;
  changed_by: string;
  change_reason?: string;
  metadata?: Record<string, any>;
  changed_at: Date;
}

export interface CreateOrderStatusHistoryInput {
  order_id: string;
  old_status?: OrderStatus;
  new_status: OrderStatus;
  changed_by: string;
  change_reason?: string;
  metadata?: Record<string, any>;
}

// ============================================================================
// CALCULATION HELPERS
// ============================================================================

export function calculateOrderItemTotals(item: CreateOrderItemInput): { total_price: number; tax_amount: number } {
  const taxRate = item.tax_rate || 0;
  const total_price = item.quantity * item.unit_price;
  const tax_amount = total_price * (taxRate > 1 ? taxRate / 100 : taxRate);
  return { total_price, tax_amount };
}

export function calculateOrderTotals(
  items: CreateOrderItemInput[],
  shipping_total: number = 0,
  discount_total: number = 0,
  providedTotals?: Partial<OrderTotals>
): OrderTotals {
  if (providedTotals?.subtotal !== undefined || providedTotals?.tax_total !== undefined || providedTotals?.grand_total !== undefined) {
    const subtotal = providedTotals.subtotal ?? items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
    const tax_total = providedTotals.tax_total ?? items.reduce((sum, item) => {
      const taxRate = item.tax_rate || 0;
      return sum + item.quantity * item.unit_price * (taxRate > 1 ? taxRate / 100 : taxRate);
    }, 0);
    const final_shipping = providedTotals.shipping_total ?? shipping_total;
    const final_discount = providedTotals.discount_total ?? discount_total;
    const grand_total = providedTotals.grand_total ?? subtotal + tax_total + final_shipping - final_discount;
    return { subtotal, tax_total, shipping_total: final_shipping, discount_total: final_discount, grand_total };
  }

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const tax_total = items.reduce((sum, item) => {
    const taxRate = item.tax_rate || 0;
    return sum + item.quantity * item.unit_price * (taxRate > 1 ? taxRate / 100 : taxRate);
  }, 0);
  const grand_total = subtotal + tax_total + shipping_total - discount_total;
  return { subtotal, tax_total, shipping_total, discount_total, grand_total };
}
