import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { ContentPersonalizationService } from '../services/content-personalization.service';
import { UserSegmentationService } from '../services/user-segmentation.service';
import { RulesEngineService } from '../services/rules-engine.service';
import { PersonalizationAnalyticsService } from '../services/personalization-analytics.service';

const router = Router();
const prisma = new PrismaClient();

const personalizationService = new ContentPersonalizationService(prisma);
const segmentationService = new UserSegmentationService(prisma);
const rulesEngine = new RulesEngineService(prisma);
const analyticsService = new PersonalizationAnalyticsService(prisma);

router.post('/context', async (req, res) => {
  try {
    const { userId, contentType, locale } = req.body;

    if (!userId || !contentType) {
      return res.status(400).json({
        error: 'userId and contentType are required',
      });
    }

    const context = await personalizationService.getPersonalizationContext(
      userId,
      contentType,
      locale || 'en'
    );

    res.json(context);
  } catch (error: any) {
    console.error('Error getting personalization context:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/homepage', async (req, res) => {
  try {
    const { userId, locale } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const homepage = await personalizationService.getPersonalizedHomepage(
      userId as string,
      (locale as string) || 'en'
    );

    res.json(homepage);
  } catch (error: any) {
    console.error('Error getting personalized homepage:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/search-results', async (req, res) => {
  try {
    const { userId, searchQuery, results, filters } = req.body;

    if (!userId || !searchQuery || !results) {
      return res.status(400).json({
        error: 'userId, searchQuery, and results are required',
      });
    }

    const personalizedResults =
      await personalizationService.personalizeSearchResults(
        userId,
        searchQuery,
        results,
        filters
      );

    res.json({ results: personalizedResults });
  } catch (error: any) {
    console.error('Error personalizing search results:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/navigation/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const navigation = await personalizationService.getPersonalizedNavigation(
      userId
    );

    res.json(navigation);
  } catch (error: any) {
    console.error('Error getting personalized navigation:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/pricing', async (req, res) => {
  try {
    const { userId, partIds } = req.body;

    if (!userId || !partIds || !Array.isArray(partIds)) {
      return res.status(400).json({
        error: 'userId and partIds array are required',
      });
    }

    const pricing = await personalizationService.getPersonalizedPricing(
      userId,
      partIds
    );

    const pricingObject: any = {};
    pricing.forEach((value, key) => {
      pricingObject[key] = value;
    });

    res.json({ pricing: pricingObject });
  } catch (error: any) {
    console.error('Error getting personalized pricing:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/content-blocks', async (req, res) => {
  try {
    const { userId, blockType, context } = req.body;

    if (!userId || !blockType) {
      return res.status(400).json({
        error: 'userId and blockType are required',
      });
    }

    const blocks = await personalizationService.getPersonalizedContentBlocks(
      userId,
      blockType,
      context
    );

    res.json({ blocks });
  } catch (error: any) {
    console.error('Error getting personalized content blocks:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/email-content', async (req, res) => {
  try {
    const { userId, emailType, data } = req.body;

    if (!userId || !emailType) {
      return res.status(400).json({
        error: 'userId and emailType are required',
      });
    }

    const email = await personalizationService.generatePersonalizedEmail(
      userId,
      emailType,
      data
    );

    res.json(email);
  } catch (error: any) {
    console.error('Error generating personalized email:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/segments/evaluate', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const result = await segmentationService.evaluateUserSegments(userId);

    res.json(result);
  } catch (error: any) {
    console.error('Error evaluating segments:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/segments/bulk-evaluate', async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds)) {
      return res.status(400).json({ error: 'userIds array is required' });
    }

    const results = await segmentationService.bulkEvaluateSegments(userIds);

    res.json({ results });
  } catch (error: any) {
    console.error('Error bulk evaluating segments:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/rules/test', async (req, res) => {
  try {
    const { ruleId, userId, context } = req.body;

    if (!ruleId || !userId) {
      return res.status(400).json({
        error: 'ruleId and userId are required',
      });
    }

    const result = await rulesEngine.testRule(ruleId, context);

    res.json(result);
  } catch (error: any) {
    console.error('Error testing rule:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/metrics', async (req, res) => {
  try {
    const { contentType, startDate, endDate, ruleId, segmentId } = req.query;

    let dateRange;
    if (startDate && endDate) {
      dateRange = {
        start: new Date(startDate as string),
        end: new Date(endDate as string),
      };
    }

    const metrics = await analyticsService.getMetricsSummary(
      contentType as string,
      dateRange
    );

    res.json(metrics);
  } catch (error: any) {
    console.error('Error getting metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/rules', async (req, res) => {
  try {
    const {
      name,
      description,
      ruleType,
      conditions,
      actions,
      targetSegments,
      priority,
      startDate,
      endDate,
      createdBy,
    } = req.body;

    if (!name || !ruleType || !actions || !createdBy) {
      return res.status(400).json({
        error: 'name, ruleType, actions, and createdBy are required',
      });
    }

    const rule = await rulesEngine.createRule({
      name,
      description,
      ruleType,
      conditions: conditions || { rules: [], logic: 'AND' },
      actions,
      targetSegments: targetSegments || [],
      priority,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      createdBy,
    });

    res.status(201).json(rule);
  } catch (error: any) {
    console.error('Error creating rule:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      conditions,
      actions,
      targetSegments,
      priority,
      active,
      startDate,
      endDate,
    } = req.body;

    const rule = await rulesEngine.updateRule(id, {
      name,
      description,
      conditions,
      actions,
      targetSegments,
      priority,
      active,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    res.json(rule);
  } catch (error: any) {
    console.error('Error updating rule:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/rules', async (req, res) => {
  try {
    const { ruleType, active } = req.query;

    const where: any = {};

    if (ruleType) {
      where.ruleType = ruleType;
    }

    if (active !== undefined) {
      where.active = active === 'true';
    }

    const rules = await prisma.contentPersonalizationRule.findMany({
      where,
      orderBy: { priority: 'desc' },
      include: { testingVariants: true },
    });

    res.json({ rules });
  } catch (error: any) {
    console.error('Error getting rules:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await rulesEngine.deleteRule(id);

    res.status(204).send();
  } catch (error: any) {
    console.error('Error deleting rule:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/segments', async (req, res) => {
  try {
    const { segmentType, active } = req.query;

    const where: any = {};

    if (segmentType) {
      where.segmentType = segmentType;
    }

    if (active !== undefined) {
      where.active = active === 'true';
    }

    const segments = await prisma.userSegment.findMany({
      where,
      include: {
        users: {
          select: { userId: true, score: true, memberSince: true },
          take: 10,
        },
      },
    });

    res.json({ segments });
  } catch (error: any) {
    console.error('Error getting segments:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/segments', async (req, res) => {
  try {
    const { name, description, segmentType, rules } = req.body;

    if (!name || !segmentType || !rules) {
      return res.status(400).json({
        error: 'name, segmentType, and rules are required',
      });
    }

    const segment = await segmentationService.createSegment({
      name,
      description,
      segmentType,
      rules,
    });

    res.status(201).json(segment);
  } catch (error: any) {
    console.error('Error creating segment:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/coverage', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateRange;
    if (startDate && endDate) {
      dateRange = {
        start: new Date(startDate as string),
        end: new Date(endDate as string),
      };
    }

    const coverage = await analyticsService.getPersonalizationCoverage(
      dateRange
    );

    res.json(coverage);
  } catch (error: any) {
    console.error('Error getting coverage:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/segment-performance', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateRange;
    if (startDate && endDate) {
      dateRange = {
        start: new Date(startDate as string),
        end: new Date(endDate as string),
      };
    }

    const performance = await analyticsService.getSegmentPerformance(dateRange);

    res.json({ performance });
  } catch (error: any) {
    console.error('Error getting segment performance:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/rule-performance', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateRange;
    if (startDate && endDate) {
      dateRange = {
        start: new Date(startDate as string),
        end: new Date(endDate as string),
      };
    }

    const performance = await analyticsService.getRulePerformance(dateRange);

    res.json({ performance });
  } catch (error: any) {
    console.error('Error getting rule performance:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/metrics/track', async (req, res) => {
  try {
    const { userId, contentType, metric, value, metadata } = req.body;

    if (!userId || !contentType || !metric || value === undefined) {
      return res.status(400).json({
        error: 'userId, contentType, metric, and value are required',
      });
    }

    await personalizationService.trackMetric(
      userId,
      contentType,
      metric,
      value,
      metadata
    );

    res.status(201).json({ success: true });
  } catch (error: any) {
    console.error('Error tracking metric:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
