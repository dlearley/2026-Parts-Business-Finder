import { PrismaClient } from '@prisma/client';
import { UserSegmentationService } from '../user-segmentation.service';

jest.mock('@prisma/client');

describe('UserSegmentationService', () => {
  let service: UserSegmentationService;
  let prisma: jest.Mocked<PrismaClient>;

  beforeEach(() => {
    prisma = new PrismaClient() as jest.Mocked<PrismaClient>;
    service = new UserSegmentationService(prisma);
  });

  describe('evaluateUserSegments', () => {
    it('should evaluate user segments successfully', async () => {
      const mockUser = {
        id: 'user1',
        email: 'test@example.com',
        createdAt: new Date(),
        profile: { loyaltyTier: 'gold' },
        preferences: {},
        vehicles: [],
        interactions: [],
      };

      const mockSegment = {
        id: 'segment1',
        name: 'Gold Members',
        segmentType: 'loyalty',
        rules: {
          conditions: [
            { field: 'profile.loyaltyTier', operator: 'equals', value: 'gold', weight: 1 },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
        active: true,
      };

      prisma.user.findUnique = jest.fn().mockResolvedValue(mockUser);
      prisma.userSegment.findMany = jest.fn().mockResolvedValue([mockSegment]);
      prisma.userSegmentMembership.upsert = jest.fn().mockResolvedValue({});

      const result = await service.evaluateUserSegments('user1');

      expect(result.userId).toBe('user1');
      expect(result.segments.length).toBeGreaterThan(0);
      expect(prisma.userSegmentMembership.upsert).toHaveBeenCalled();
    });

    it('should throw error for non-existent user', async () => {
      prisma.user.findUnique = jest.fn().mockResolvedValue(null);

      await expect(service.evaluateUserSegments('invalid')).rejects.toThrow();
    });
  });

  describe('getUserSegments', () => {
    it('should return user segments ordered by score', async () => {
      const mockMemberships = [
        {
          segmentId: 'seg1',
          score: 0.9,
          memberSince: new Date(),
          segment: { name: 'VIP', segmentType: 'loyalty' },
        },
        {
          segmentId: 'seg2',
          score: 0.7,
          memberSince: new Date(),
          segment: { name: 'Active', segmentType: 'engagement' },
        },
      ];

      prisma.userSegmentMembership.findMany = jest.fn().mockResolvedValue(mockMemberships);

      const result = await service.getUserSegments('user1');

      expect(result.length).toBe(2);
      expect(result[0].segmentName).toBe('VIP');
      expect(result[0].score).toBe(0.9);
    });
  });

  describe('createSegment', () => {
    it('should create a new segment', async () => {
      const segmentData = {
        name: 'Test Segment',
        description: 'Test description',
        segmentType: 'behavioral',
        rules: { conditions: [], logic: 'AND' },
      };

      const mockSegment = { id: 'seg1', ...segmentData, active: true };
      prisma.userSegment.create = jest.fn().mockResolvedValue(mockSegment);

      const result = await service.createSegment(segmentData);

      expect(result.name).toBe('Test Segment');
      expect(prisma.userSegment.create).toHaveBeenCalled();
    });
  });

  describe('getSegmentStatistics', () => {
    it('should return segment statistics', async () => {
      const mockMemberships = [
        { userId: 'user1', score: 0.8, memberSince: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
        { userId: 'user2', score: 0.9, memberSince: new Date() },
      ];

      prisma.userSegmentMembership.findMany = jest.fn().mockResolvedValue(mockMemberships);

      const result = await service.getSegmentStatistics('seg1');

      expect(result.memberCount).toBe(2);
      expect(result.avgScore).toBeCloseTo(0.85);
      expect(result.growth).toBeGreaterThanOrEqual(0);
    });
  });
});
