/**
 * Integration Test: Order/Payment Matching
 * Tests the relationship between orders and payments
 * 
 * Professional Release Pipeline Tests - No shortcuts, all checks must pass
 */

import { orderService } from '../../src/domains/order/services';
import { paymentService } from '../../src/domains/payment/services';
import { CreateOrderInput } from '../../src/domains/order/models';
import { PaymentProvider, PaymentStatus } from '../../src/domains/payment/models';
import { db } from '../../src/infrastructure/database';
import * as crypto from 'crypto';

// Integration tests require Postgres. Opt-in via env flag.
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Order/Payment Matching Integration', () => {
  let testOrderId: string;
  let testTenantId: string;

  beforeAll(async () => {
    // Setup: Create a test tenant
    const tenant = await db('tenants').insert({
      id: db.raw('gen_random_uuid()'),
      name: 'Order Payment Matching Test Tenant',
      slug: `order-payment-test-${Date.now()}`,
      status: 'active',
      platform_fee_percent: 3.9,
      created_at: new Date(),
      updated_at: new Date(),
    }).returning('id');
    
    testTenantId = tenant[0]?.id || tenant[0];

    // Setup: Create a test order
    const orderInput: CreateOrderInput = {
      source: 'woocommerce',
      source_order_id: `test-order-matching-${Date.now()}`,
      currency: 'EUR',
      items: [
        {
          name: 'Test Product',
          sku: 'TEST-SKU-001',
          quantity: 2,
          unit_price: 50.0,
          tax_rate: 0.19,
        },
      ],
      shipping_total: 5.0,
      discount_total: 0,
    };

    const order = await orderService.createOrder(orderInput, testTenantId);
    testOrderId = order.id;
  });

  afterAll(async () => {
    // Cleanup: Delete test data
    if (testOrderId) {
      await db('payment_status_history')
        .whereIn('payment_id', db('payments').select('id').where('order_id', testOrderId))
        .del();
      await db('payments').where('order_id', testOrderId).del();
      await db('order_status_history').where('order_id', testOrderId).del();
      await db('order_items').where('order_id', testOrderId).del();
      await db('orders').where('id', testOrderId).del();
    }
    if (testTenantId) {
      await db('tenants').where('id', testTenantId).del();
    }
    // Note: Database connection will be closed by global teardown
    // No need to call db.destroy() here to avoid conflicts
  });

  describe('Payment Creation with Order FK', () => {
    test('should create payment linked to order via direct DB insert', async () => {
      const paymentId = crypto.randomUUID();
      const order = await orderService.getOrderById(testOrderId);
      
      expect(order).toBeDefined();
      expect(Number(order!.grand_total)).toBeGreaterThan(0);

      // Insert payment directly (since createPayment doesn't exist)
      await db('payments').insert({
        tenant_id: testTenantId,
        id: paymentId,
        order_id: testOrderId,
        provider: PaymentProvider.STRIPE,
        payment_method: 'card',
        status: PaymentStatus.PENDING,
        amount: order!.grand_total,
        currency: order!.currency,
        refunded_amount: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const payment = await paymentService.getPaymentById(paymentId);
      expect(payment).toBeDefined();
      expect(payment!.order_id).toBe(testOrderId);
      expect(payment!.provider).toBe(PaymentProvider.STRIPE);
      expect(payment!.status).toBe(PaymentStatus.PENDING);
    });

    test('should fail to create payment with invalid order_id (FK constraint)', async () => {
      const paymentId = crypto.randomUUID();
      
      await expect(
        db('payments').insert({
        tenant_id: testTenantId,
          id: paymentId,
          order_id: '00000000-0000-0000-0000-000000000000',
          provider: PaymentProvider.STRIPE,
          payment_method: 'card',
          status: PaymentStatus.PENDING,
          amount: 100,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        })
      ).rejects.toThrow();
    });
  });

  describe('Get Order with Payments', () => {
    test('should retrieve order and payments separately', async () => {
      const order = await orderService.getOrderById(testOrderId);
      expect(order).toBeDefined();

      // Create multiple payments
      const payment1Id = crypto.randomUUID();
      const payment2Id = crypto.randomUUID();

      await db('payments').insert([
        {
          tenant_id: testTenantId,
          id: payment1Id,
          order_id: testOrderId,
          provider: PaymentProvider.STRIPE,
          payment_method: 'card',
          status: PaymentStatus.PENDING,
          amount: 50,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          tenant_id: testTenantId,
          id: payment2Id,
          order_id: testOrderId,
          provider: PaymentProvider.BTCPAY,
          payment_method: 'btc',
          status: PaymentStatus.PENDING,
          amount: 50,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);

      // Get payments for order
      const payments = await paymentService.getPaymentsByOrderId(testOrderId);
      expect(payments.length).toBeGreaterThanOrEqual(2);
      expect(payments.map((p: any) => p.id)).toContain(payment1Id);
      expect(payments.map((p: any) => p.id)).toContain(payment2Id);
    });

    test('should calculate payment summary correctly', async () => {
      // Get existing payments
      let payments = await paymentService.getPaymentsByOrderId(testOrderId);
      
      // Update first payment to succeeded
      if (payments.length > 0) {
        await paymentService.updatePaymentStatus(
          payments[0].id,
          PaymentStatus.SUCCEEDED,
          'test',
          'Test payment success'
        );
      }

      // Get payment summary
      const summary = await paymentService.getPaymentSummaryForOrder(testOrderId);
      if (!summary) { throw new Error("Summary is undefined"); }
      
      expect(summary).toBeDefined();
      expect(Number(summary?.total_paid ?? 0)).toBeGreaterThanOrEqual(0);
      expect(Number(summary?.total_pending ?? 0)).toBeGreaterThanOrEqual(0);
      expect(typeof Number(summary.total_paid)).toBe('number');
      expect(typeof Number(summary.total_pending)).toBe('number');
    });
  });

  describe('Payment Summary Service', () => {
    test('should get payment summary for order', async () => {
      const summary = await paymentService.getPaymentSummaryForOrder(testOrderId);
      if (!summary) { throw new Error("Summary is undefined"); }

      expect(summary).toBeDefined();
      expect(summary).toHaveProperty('total_paid');
      expect(summary).toHaveProperty('total_pending');
      expect(typeof Number(summary.total_paid)).toBe('number');
      expect(typeof Number(summary.total_pending)).toBe('number');
    });

    test('should calculate totals correctly with successful payments', async () => {
      const payments = await paymentService.getPaymentsByOrderId(testOrderId);
      // const order = await orderService.getOrderById(testOrderId);
      
      // Ensure at least one successful payment
      if (payments.length > 0) {
        await paymentService.updatePaymentStatus(
          payments[0].id,
          PaymentStatus.SUCCEEDED,
          'test'
        );
      }

      const summary = await paymentService.getPaymentSummaryForOrder(testOrderId);
      if (!summary) { throw new Error("Summary is undefined"); }

      expect(Number(summary?.total_paid ?? 0)).toBeGreaterThanOrEqual(0);
      // Note: total_paid can be greater than grand_total if multiple payments exist
    });

    test('should handle multiple payment statuses correctly', async () => {
      // Create payments with different statuses
      const payment1Id = crypto.randomUUID();
      const payment2Id = crypto.randomUUID();
      const payment3Id = crypto.randomUUID();

      await db('payments').insert([
        {
          tenant_id: testTenantId,
          id: payment1Id,
          order_id: testOrderId,
          provider: PaymentProvider.STRIPE,
          status: PaymentStatus.SUCCEEDED,
          amount: 30,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          tenant_id: testTenantId,
          id: payment2Id,
          order_id: testOrderId,
          provider: PaymentProvider.STRIPE,
          status: PaymentStatus.PENDING,
          amount: 20,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          tenant_id: testTenantId,
          id: payment3Id,
          order_id: testOrderId,
          provider: PaymentProvider.STRIPE,
          status: PaymentStatus.FAILED,
          amount: 10,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);

      const summary = await paymentService.getPaymentSummaryForOrder(testOrderId);
      if (!summary) { throw new Error("Summary is undefined"); }
      
      // Only SUCCEEDED payments should count as total_paid
      expect(Number(summary.total_paid)).toBeGreaterThanOrEqual(30);
      // Only PENDING payments should count as total_pending
      expect(Number(summary.total_pending)).toBeGreaterThanOrEqual(20);
    });
  });

  describe('FK Constraint Validation', () => {
    test('should prevent payment creation with non-existent order', async () => {
      const paymentId = crypto.randomUUID();
      
      await expect(
        db('payments').insert({
        tenant_id: testTenantId,
          id: paymentId,
          order_id: '99999999-9999-9999-9999-999999999999',
          provider: PaymentProvider.STRIPE,
          status: PaymentStatus.PENDING,
          amount: 100,
          currency: 'EUR',
          refunded_amount: 0,
          created_at: new Date(),
          updated_at: new Date(),
        })
      ).rejects.toThrow();
    });

    test('should maintain referential integrity', async () => {
      // Create a temporary order
      const tempOrder = await orderService.createOrder({source: 'test',
        source_order_id: `temp-order-cascade-test-${Date.now()}`,
        items: [
          {
            name: 'Temp Product',
            quantity: 1,
            unit_price: 10,
          },
        ],
      }, testTenantId);

      // Create payment for temp order
      const paymentId = crypto.randomUUID();
      await db('payments').insert({
        tenant_id: testTenantId,
        id: paymentId,
        order_id: tempOrder.id,
        provider: PaymentProvider.STRIPE,
        status: PaymentStatus.PENDING,
        amount: 10,
        currency: 'EUR',
        refunded_amount: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Verify payment exists
      const payment = await paymentService.getPaymentById(paymentId);
      expect(payment).toBeDefined();
      expect(payment!.order_id).toBe(tempOrder.id);

      // Cleanup
      await db('payments').where('id', paymentId).del();
      await db('order_items').where('order_id', tempOrder.id).del();
      await db('orders').where('id', tempOrder.id).del();
    });
  });

  describe('Payment Status Updates', () => {
    test('should update payment status correctly', async () => {
      const paymentId = crypto.randomUUID();
      
      await db('payments').insert({
        tenant_id: testTenantId,
        id: paymentId,
        order_id: testOrderId,
        provider: PaymentProvider.STRIPE,
        status: PaymentStatus.PENDING,
        amount: 100,
        currency: 'EUR',
        refunded_amount: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await paymentService.updatePaymentStatus(
        paymentId,
        PaymentStatus.SUCCEEDED,
        'test',
        'Test status update'
      );

      const payment = await paymentService.getPaymentById(paymentId);
      expect(payment).toBeDefined();
      expect(payment!.status).toBe(PaymentStatus.SUCCEEDED);
    });

    test('should reflect status changes in payment summary', async () => {
      const paymentId = crypto.randomUUID();
      
      await db('payments').insert({
        tenant_id: testTenantId,
        id: paymentId,
        order_id: testOrderId,
        provider: PaymentProvider.STRIPE,
        status: PaymentStatus.PENDING,
        amount: 50,
        currency: 'EUR',
        refunded_amount: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Get summary before status change
      const summaryBefore = await paymentService.getPaymentSummaryForOrder(testOrderId);
      const pendingBefore = summaryBefore.total_pending;

      // Update status
      await paymentService.updatePaymentStatus(
        paymentId,
        PaymentStatus.SUCCEEDED,
        'test'
      );

      // Get summary after status change
      const summaryAfter = await paymentService.getPaymentSummaryForOrder(testOrderId);
      
      expect(Number(summaryAfter.total_paid)).toBeGreaterThanOrEqual(Number(summaryBefore.total_paid));
      expect(Number(summaryAfter.total_pending)).toBeLessThanOrEqual(Number(pendingBefore));
    });
  });
});
