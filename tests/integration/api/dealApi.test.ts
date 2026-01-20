import request from 'supertest';
import express, { Application } from 'express';
import { Pool } from 'pg';
import { DealController } from '@/controllers/dealController';
import { DealService } from '@/services/dealService';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

describe('Deal API Integration Tests', () => {
  let app: Application;
  let db: Pool;
  let dealService: DealService;
  let dealController: DealController;
  let authToken: string;

  beforeAll(async () => {
    // Setup test database
    db = new Pool({
      host: process.env.TEST_DB_HOST || 'localhost',
      port: parseInt(process.env.TEST_DB_PORT || '5432'),
      database: process.env.TEST_DB_NAME || 'testdb',
      user: process.env.TEST_DB_USER || 'testuser',
      password: process.env.TEST_DB_PASSWORD || 'testpass',
      max: 5
    });

    await db.connect();

    // Setup application
    app = express();
    app.use(express.json());

    dealService = new DealService(db, null);
    dealController = new DealController(dealService);

    // Setup routes
    app.post('/api/v1/auth/login', async (req, res) => {
      // Mock authentication - return test token
      res.json({
        token: 'test-auth-token',
        user: { id: 'user-123', email: 'test@example.com' }
      });
    });

    app.post('/api/v1/crm/deals', dealController.createDeal);
    app.get('/api/v1/crm/deals/:id', dealController.getDeal);
    app.put('/api/v1/crm/deals/:id', dealController.updateDeal);
    app.delete('/api/v1/crm/deals/:id', dealController.deleteDeal);
    app.get('/api/v1/crm/deals', dealController.listDeals);

    // Login to get auth token
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'testpass' });

    authToken = loginResponse.body.token;
  });

  afterAll(async () => {
    // Cleanup test data
    await db.query('DELETE FROM deals WHERE title LIKE $1', ['Test Deal%']);
    await db.query('DELETE FROM leads WHERE email LIKE $1', ['test-%@example.com']);
    await db.end();
  });

  beforeEach(async () => {
    // Cleanup before each test
    await db.query('DELETE FROM deals WHERE title LIKE $1', ['Test Deal%']);
  });

  describe('POST /api/v1/crm/deals', () => {
    it('should create a new deal', async () => {
      // First create a lead
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-123', 'test-lead@example.com', 'Test Lead', 'new']
      );

      const dealData = {
        lead_id: 'lead-123',
        title: 'Test Deal',
        amount: 10000,
        stage: 'prospecting',
        probability: 20,
        expected_close_date: '2024-12-31',
      };

      const response = await request(app)
        .post('/api/v1/crm/deals')
        .set('Authorization', `Bearer ${authToken}`)
        .send(dealData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe(dealData.title);
      expect(response.body.amount).toBe(dealData.amount);
    });

    it('should update lead status when deal is created', async () => {
      // Create a lead
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-456', 'test-lead2@example.com', 'Test Lead 2', 'new']
      );

      const dealData = {
        lead_id: 'lead-456',
        title: 'Test Deal 2',
        amount: 15000,
        stage: 'proposal',
        probability: 50,
        expected_close_date: '2024-12-31',
      };

      await request(app)
        .post('/api/v1/crm/deals')
        .set('Authorization', `Bearer ${authToken}`)
        .send(dealData)
        .expect(201);

      // Verify lead status updated
      const leadResult = await db.query('SELECT status FROM leads WHERE id = $1', ['lead-456']);
      expect(leadResult.rows[0].status).toBe('converted');
    });

    it('should fail without authentication', async () => {
      const dealData = {
        lead_id: 'lead-123',
        title: 'Test Deal',
        amount: 10000,
        stage: 'prospecting',
        probability: 20,
      };

      await request(app)
        .post('/api/v1/crm/deals')
        .send(dealData)
        .expect(401);
    });

    it('should fail with validation errors', async () => {
      const invalidDealData = {
        lead_id: 'lead-123',
        title: 'Test Deal',
        amount: -1000, // Invalid
        stage: 'invalid-stage', // Invalid
        probability: 150, // Invalid
      };

      const response = await request(app)
        .post('/api/v1/crm/deals')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidDealData)
        .expect(400);

      expect(response.body).toHaveProperty('errors');
    });
  });

  describe('GET /api/v1/crm/deals/:id', () => {
    it('should retrieve a deal by ID', async () => {
      // Create a deal first
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-789', 'test-lead3@example.com', 'Test Lead 3', 'new']
      );

      const createResult = await db.query(
        'INSERT INTO deals (id, lead_id, title, amount, stage, probability, expected_close_date) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
        ['deal-retrieve-test', 'lead-789', 'Test Deal Retrieve', 20000, 'proposal', 50, '2024-12-31']
      );

      const response = await request(app)
        .get('/api/v1/crm/deals/deal-retrieve-test')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.id).toBe('deal-retrieve-test');
      expect(response.body.title).toBe('Test Deal Retrieve');
    });

    it('should return 404 for non-existent deal', async () => {
      await request(app)
        .get('/api/v1/crm/deals/non-existent')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('PUT /api/v1/crm/deals/:id', () => {
    it('should update a deal', async () => {
      // Create a deal
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-update', 'test-lead-update@example.com', 'Test Lead Update', 'converted']
      );

      await db.query(
        'INSERT INTO deals (id, lead_id, title, amount, stage, probability, expected_close_date) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        ['deal-update-test', 'lead-update', 'Test Deal Update', 10000, 'prospecting', 20, '2024-12-31']
      );

      const updateData = {
        amount: 25000,
        stage: 'negotiation',
        probability: 70,
      };

      const response = await request(app)
        .put('/api/v1/crm/deals/deal-update-test')
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.amount).toBe(25000);
      expect(response.body.stage).toBe('negotiation');
      expect(response.body.probability).toBe(70);
    });

    it('should log activity when deal is updated', async () => {
      // Create a deal
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-activity', 'test-activity@example.com', 'Test Lead Activity', 'converted']
      );

      await db.query(
        'INSERT INTO deals (id, lead_id, title, amount, stage, probability, expected_close_date) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        ['deal-activity-test', 'lead-activity', 'Test Deal Activity', 10000, 'prospecting', 20, '2024-12-31']
      );

      const updateData = { stage: 'closed_won' };

      await request(app)
        .put('/api/v1/crm/deals/deal-activity-test')
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      // Verify activity was logged
      const activityResult = await db.query(
        'SELECT * FROM activities WHERE entity_type = $1 AND entity_id = $2',
        ['deal', 'deal-activity-test']
      );

      expect(activityResult.rows.length).toBeGreaterThan(0);
      expect(activityResult.rows[0].action).toBe('updated');
    });
  });

  describe('DELETE /api/v1/crm/deals/:id', () => {
    it('should delete a deal', async () => {
      // Create a deal
      await db.query(
        'INSERT INTO leads (id, email, name, status) VALUES ($1, $2, $3, $4)',
        ['lead-delete', 'test-delete@example.com', 'Test Lead Delete', 'converted']
      );

      await db.query(
        'INSERT INTO deals (id, lead_id, title, amount, stage, probability, expected_close_date) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        ['deal-delete-test', 'lead-delete', 'Test Deal Delete', 10000, 'prospecting', 20, '2024-12-31']
      );

      await request(app)
        .delete('/api/v1/crm/deals/deal-delete-test')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);

      // Verify deal is deleted
      const dealResult = await db.query('SELECT * FROM deals WHERE id = $1', ['deal-delete-test']);
      expect(dealResult.rows.length).toBe(0);
    });
  });
});
