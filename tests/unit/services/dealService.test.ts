import { DealService } from '@/services/dealService';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

describe('DealService', () => {
  let dealService: DealService;
  let mockDb: any;
  let mockRedis: any;

  beforeEach(() => {
    // Mock database and cache
    mockDb = {
      query: jest.fn(),
      connect: jest.fn(),
    };

    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      expire: jest.fn(),
    };

    dealService = new DealService(mockDb, mockRedis);
  });

  describe('createDeal', () => {
    it('should create a deal with valid input', async () => {
      const dealData = {
        lead_id: '123',
        title: 'Test Deal',
        amount: 10000,
        stage: 'prospecting',
        probability: 20,
        expected_close_date: '2024-12-31',
      };

      mockDb.query.mockResolvedValueOnce({
        rows: [{ id: 'deal-123', ...dealData }]
      });

      const result = await dealService.createDeal(dealData);

      expect(result).toBeDefined();
      expect(result.id).toBe('deal-123');
      expect(result.title).toBe(dealData.title);
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO deals'),
        expect.arrayContaining([
          dealData.lead_id,
          dealData.title,
          dealData.amount,
        ])
      );
    });

    it('should fail with invalid amount', async () => {
      const dealData = {
        lead_id: '123',
        title: 'Test Deal',
        amount: -1000, // Invalid negative amount
        stage: 'prospecting',
        probability: 20,
        expected_close_date: '2024-12-31',
      };

      await expect(dealService.createDeal(dealData))
        .rejects
        .toThrow('Invalid amount: must be greater than 0');
    });

    it('should fail with invalid probability', async () => {
      const dealData = {
        lead_id: '123',
        title: 'Test Deal',
        amount: 10000,
        stage: 'prospecting',
        probability: 150, // Invalid probability > 100
        expected_close_date: '2024-12-31',
      };

      await expect(dealService.createDeal(dealData))
        .rejects
        .toThrow('Invalid probability: must be between 0 and 100');
    });

    it('should cache the created deal', async () => {
      const dealData = {
        lead_id: '123',
        title: 'Test Deal',
        amount: 10000,
        stage: 'prospecting',
        probability: 20,
        expected_close_date: '2024-12-31',
      };

      mockDb.query.mockResolvedValueOnce({
        rows: [{ id: 'deal-123', ...dealData }]
      });

      await dealService.createDeal(dealData);

      expect(mockRedis.set).toHaveBeenCalledWith(
        expect.stringContaining('deal:deal-123'),
        expect.any(String),
        expect.any(Object)
      );
    });
  });

  describe('getDealById', () => {
    it('should return deal from cache if available', async () => {
      const cachedDeal = {
        id: 'deal-123',
        title: 'Cached Deal',
        amount: 10000,
      };

      mockRedis.get.mockResolvedValueOnce(JSON.stringify(cachedDeal));

      const result = await dealService.getDealById('deal-123');

      expect(result).toEqual(cachedDeal);
      expect(mockDb.query).not.toHaveBeenCalled();
    });

    it('should fetch deal from database if not cached', async () => {
      const dbDeal = {
        id: 'deal-123',
        title: 'Database Deal',
        amount: 10000,
      };

      mockRedis.get.mockResolvedValueOnce(null);
      mockDb.query.mockResolvedValueOnce({
        rows: [dbDeal]
      });

      const result = await dealService.getDealById('deal-123');

      expect(result).toEqual(dbDeal);
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        expect.arrayContaining(['deal-123'])
      );
    });

    it('should throw error if deal not found', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockDb.query.mockResolvedValueOnce({
        rows: []
      });

      await expect(dealService.getDealById('deal-123'))
        .rejects
        .toThrow('Deal not found');
    });
  });

  describe('updateDeal', () => {
    it('should update deal successfully', async () => {
      const updateData = {
        amount: 15000,
        stage: 'proposal',
        probability: 50,
      };

      const updatedDeal = {
        id: 'deal-123',
        title: 'Test Deal',
        ...updateData,
      };

      mockDb.query.mockResolvedValueOnce({
        rows: [updatedDeal]
      });

      const result = await dealService.updateDeal('deal-123', updateData);

      expect(result).toEqual(updatedDeal);
      expect(mockRedis.del).toHaveBeenCalledWith(expect.stringContaining('deal:deal-123'));
    });

    it('should fail to update with invalid stage', async () => {
      const updateData = {
        stage: 'invalid_stage',
      };

      await expect(dealService.updateDeal('deal-123', updateData))
        .rejects
        .toThrow('Invalid stage');
    });
  });

  describe('deleteDeal', () => {
    it('should delete deal successfully', async () => {
      mockDb.query.mockResolvedValueOnce({
        rowCount: 1
      });

      await dealService.deleteDeal('deal-123');

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM deals'),
        expect.arrayContaining(['deal-123'])
      );
      expect(mockRedis.del).toHaveBeenCalledWith(expect.stringContaining('deal:deal-123'));
    });

    it('should throw error if deal does not exist', async () => {
      mockDb.query.mockResolvedValueOnce({
        rowCount: 0
      });

      await expect(dealService.deleteDeal('deal-123'))
        .rejects
        .toThrow('Deal not found');
    });
  });
});
