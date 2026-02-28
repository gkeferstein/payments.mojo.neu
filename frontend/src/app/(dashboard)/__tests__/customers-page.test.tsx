/**
 * Tests for Customers Page Logic
 */

import { Customer } from '@/types';

describe('Customers Page Logic', () => {
  it('should format customer name correctly', () => {
    const getCustomerName = (customer: Customer): string => {
      if (customer.first_name || customer.last_name) {
        return [customer.first_name, customer.last_name].filter(Boolean).join(' ');
      }
      if (customer.name) {
        return customer.name;
      }
      return customer.email;
    };

    expect(getCustomerName({
      id: '1',
      first_name: 'John',
      last_name: 'Doe',
      email: 'john@example.com',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    })).toBe('John Doe');

    expect(getCustomerName({
      id: '2',
      name: 'Jane Smith',
      email: 'jane@example.com',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    })).toBe('Jane Smith');

    expect(getCustomerName({
      id: '3',
      email: 'test@example.com',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    })).toBe('test@example.com');
  });

  it('should format customer location', () => {
    const getCustomerLocation = (customer: Customer): string | null => {
      const parts = [customer.city, customer.country].filter(Boolean);
      return parts.length > 0 ? parts.join(', ') : null;
    };

    expect(getCustomerLocation({
      id: '1',
      city: 'Berlin',
      country: 'Deutschland',
      email: 'test@example.com',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    })).toBe('Berlin, Deutschland');

    expect(getCustomerLocation({
      id: '2',
      email: 'test@example.com',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    })).toBeNull();
  });
});
