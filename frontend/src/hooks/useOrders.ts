/**
 * useOrders Hook
 * React Query Hook für Orders-Daten
 */

import { useEntityQuery } from './useEntityQuery';
import { Order } from '@/types';

export function useOrders() {
  return useEntityQuery<Order>({ queryKey: 'orders', endpoint: 'orders' });
}
