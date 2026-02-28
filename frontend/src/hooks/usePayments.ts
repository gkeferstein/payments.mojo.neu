/**
 * usePayments Hook
 * React Query Hook für Payments-Daten
 */

import { useEntityQuery } from './useEntityQuery';
import { Payment } from '@/types';

export function usePayments() {
  return useEntityQuery<Payment>({ queryKey: 'payments', endpoint: 'payments' });
}
