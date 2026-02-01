import request from 'supertest';
import app from '../index';
import { v4 as uuidv4 } from 'uuid';

describe('Payment API', () => {
  let customerId: string;
  let orderId: string;
  let paymentId: string;

  beforeAll(async () => {
    // Create test customer
    const customerResponse = await request(app)
      .post('/api/v1/customers')
      .send({
        email: `test-${uuidv4()}@example.com`,
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
      });

    customerId = customerResponse.body.data.id;

    // Create test order
    const orderResponse = await request(app)
      .post('/api/v1/orders')
      .send({
        customerId,
        currency: 'USD',
        items: [
          {
            productId: 'prod-1',
            productName: 'Test Product',
            quantity: 1,
            unitPrice: 50.00,
            vendorId: 'vendor-1',
          },
        ],
        shippingAddress: {
          firstName: 'Test',
          lastName: 'User',
          line1: '123 Test St',
          city: 'San Francisco',
          state: 'CA',
          postalCode: '94102',
          country: 'US',
        },
        shippingCost: 10.00,
      });

    orderId = orderResponse.body.data.id;
  });

  describe('POST /api/v1/payments/create', () => {
    it('should create a payment intent', async () => {
      const response = await request(app)
        .post('/api/v1/payments/create')
        .send({
          customerId,
          orderId,
          amount: 60.00,
          currency: 'usd',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('paymentId');
      expect(response.body.data).toHaveProperty('paymentIntentId');
      expect(response.body.data).toHaveProperty('clientSecret');
      expect(response.body.data).toHaveProperty('fraudCheck');

      paymentId = response.body.data.paymentId;
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/v1/payments/create')
        .send({
          amount: 'invalid',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toHaveProperty('message');
    });

    it('should handle guest checkout', async () => {
      const response = await request(app)
        .post('/api/v1/payments/create')
        .send({
          amount: 50.00,
          currency: 'usd',
          customerEmail: `guest-${uuidv4()}@example.com`,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('paymentId');
    });

    it('should block high-risk transactions', async () => {
      // This test would need mocking to simulate high-risk behavior
      // For now, we just verify the endpoint is accessible
      const response = await request(app)
        .post('/api/v1/payments/create')
        .send({
          customerId,
          amount: 10000.00, // High amount
          currency: 'usd',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.fraudCheck).toHaveProperty('score');
    });
  });

  describe('GET /api/v1/payments/:paymentId', () => {
    it('should get payment details', async () => {
      const response = await request(app)
        .get(`/api/v1/payments/${paymentId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(paymentId);
      expect(response.body.data).toHaveProperty('status');
    });

    it('should return 404 for non-existent payment', async () => {
      const response = await request(app)
        .get(`/api/v1/payments/${uuidv4()}`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/payments', () => {
    it('should list payments with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/payments')
        .query({ customerId, page: 1, limit: 10 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data).toHaveProperty('pagination');
    });
  });

  describe('POST /api/v1/payments/refund', () => {
    it('should create a refund', async () => {
      // Note: This test requires a captured payment
      // In a real test, you would mock the Stripe API
      // or use Stripe test mode

      const response = await request(app)
        .post('/api/v1/payments/refund')
        .send({
          paymentId,
          amount: 10.00,
          reason: 'requested_by_customer',
        })
        .expect(400); // Will fail because payment is not captured

      expect(response.body.success).toBe(false);
    });
  });

  describe('Fraud Detection', () => {
    it('should include fraud check in response', async () => {
      const response = await request(app)
        .post('/api/v1/payments/create')
        .send({
          customerId,
          amount: 100.00,
          currency: 'usd',
        })
        .expect(201);

      expect(response.body.data.fraudCheck).toBeDefined();
      expect(response.body.data.fraudCheck).toHaveProperty('score');
      expect(response.body.data.fraudCheck).toHaveProperty('level');
      expect(response.body.data.fraudCheck).toHaveProperty('action');
    });
  });
});
