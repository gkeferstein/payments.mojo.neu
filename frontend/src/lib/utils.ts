import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility function to merge Tailwind CSS classes
 * Combines clsx and tailwind-merge for optimal class merging
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a numeric amount as a localized currency string.
 * Uses German locale (de-DE) by default, supports any ISO 4217 currency code.
 *
 * @param amount  - The amount in the currency's major unit (e.g. euros, not cents)
 * @param currency - ISO 4217 currency code (default: 'EUR')
 * @returns Formatted string, e.g. "1.234,56 €"
 */
export function formatCurrency(amount: number, currency: string = 'EUR'): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

