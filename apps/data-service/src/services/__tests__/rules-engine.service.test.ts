import { PrismaClient } from '@prisma/client';
import { RulesEngineService } from '../rules-engine.service';

jest.mock('@prisma/client');

describe('RulesEngineService', () => {
  let service: RulesEngineService;
  let prisma: jest.Mocked<PrismaClient>;

  beforeEach(() => {
    prisma = new PrismaClient() as jest.Mocked<PrismaClient>;
    service = new RulesEngineService(prisma);
  });

  describe('evaluateRule', () => {
    it('should match rule when conditions are met', async () => {
      const rule = {
        id: 'rule1',
        name: 'Test Rule',
        ruleType: 'visibility',
        conditions: {
          rules: [
            { type: 'segment', field: 'segments', operator: 'array_contains', value: 'vip' },
          ],
          logic: 'AND' as const,
        },
        actions: [{ type: 'show', target: 'vip-banner', value: null }],
        targetSegments: ['vip'],
        priority: 10,
        active: true,
      };

      const context = {
        userId: 'user1',
        segments: ['vip', 'frequent-buyer'],
        profile: {},
        preferences: {},
      };

      const result = await service.evaluateRule(rule, context);

      expect(result).toBe(true);
    });

    it('should not match rule when conditions are not met', async () => {
      const rule = {
        id: 'rule1',
        name: 'Test Rule',
        ruleType: 'visibility',
        conditions: {
          rules: [
            { type: 'segment', field: 'segments', operator: 'array_contains', value: 'vip' },
          ],
          logic: 'AND' as const,
        },
        actions: [],
        targetSegments: ['vip'],
        priority: 10,
        active: true,
      };

      const context = {
        userId: 'user1',
        segments: ['regular'],
        profile: {},
        preferences: {},
      };

      const result = await service.evaluateRule(rule, context);

      expect(result).toBe(false);
    });

    it('should handle OR logic correctly', async () => {
      const rule = {
        id: 'rule1',
        name: 'Test Rule',
        ruleType: 'visibility',
        conditions: {
          rules: [
            { type: 'segment', field: 'segments', operator: 'array_contains', value: 'vip' },
            { type: 'segment', field: 'segments', operator: 'array_contains', value: 'premium' },
          ],
          logic: 'OR' as const,
        },
        actions: [],
        targetSegments: [],
        priority: 10,
        active: true,
      };

      const context = {
        userId: 'user1',
        segments: ['premium'],
        profile: {},
        preferences: {},
      };

      const result = await service.evaluateRule(rule, context);

      expect(result).toBe(true);
    });

    it('should respect date range', async () => {
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const rule = {
        id: 'rule1',
        name: 'Test Rule',
        ruleType: 'visibility',
        conditions: { rules: [], logic: 'AND' as const },
        actions: [],
        targetSegments: [],
        priority: 10,
        active: true,
        startDate: futureDate,
      };

      const context = {
        userId: 'user1',
        segments: [],
        profile: {},
        preferences: {},
      };

      const result = await service.evaluateRule(rule, context);

      expect(result).toBe(false);
    });
  });

  describe('applyActions', () => {
    it('should hide element', async () => {
      const content = {
        sections: [
          { id: 'hero', visible: true },
          { id: 'deals', visible: true },
        ],
      };

      const actions = [{ type: 'hide', target: 'hero', value: null }];

      const result = await service.applyActions(actions, content);

      expect(result.sections[0].visible).toBe(false);
      expect(result.sections[1].visible).toBe(true);
    });

    it('should replace content', async () => {
      const content = {
        sections: [
          { id: 'hero', title: 'Original Title' },
        ],
      };

      const actions = [
        {
          type: 'replace',
          target: 'hero',
          value: { title: 'New Title', subtitle: 'New Subtitle' },
        },
      ];

      const result = await service.applyActions(actions, content);

      expect(result.sections[0].title).toBe('New Title');
      expect(result.sections[0].subtitle).toBe('New Subtitle');
    });
  });

  describe('createRule', () => {
    it('should create a new rule', async () => {
      const ruleData = {
        name: 'VIP Banner',
        description: 'Show VIP banner',
        ruleType: 'visibility',
        conditions: { rules: [], logic: 'AND' as const },
        actions: [{ type: 'show', target: 'vip-banner', value: null }],
        targetSegments: ['vip'],
        priority: 10,
        createdBy: 'admin',
      };

      const mockRule = { id: 'rule1', ...ruleData, active: true };
      prisma.contentPersonalizationRule.create = jest.fn().mockResolvedValue(mockRule);

      const result = await service.createRule(ruleData);

      expect(result.name).toBe('VIP Banner');
      expect(prisma.contentPersonalizationRule.create).toHaveBeenCalled();
    });
  });
});
