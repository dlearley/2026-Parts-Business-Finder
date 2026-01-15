import express, { Request, Response, NextFunction } from 'express';
import { searchService } from '../search/search-service';
import { searchAnalytics } from '../search/search-analytics';
import { rowLevelSecurity, UserContext } from '../security/row-level-security';
import { logger } from '../utils/logger';
import { config } from '../config';
import { RateLimiterMemory } from 'rate-limiter-flexible';

const router = express.Router();

const rateLimiter = new RateLimiterMemory({
  keyPrefix: 'search_api',
  points: config.rateLimit.maxRequests,
  duration: config.rateLimit.windowMs / 1000,
});

const extractUserFromRequest = (req: Request): UserContext | undefined => {
  const userId = req.headers['x-user-id'] as string;
  const userRole = req.headers['x-user-role'] as string;

  if (!userId) {
    return undefined;
  }

  return {
    id: userId,
    role: userRole || 'customer',
    permissions: [],
  };
};

const rateLimitMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = req.ip || 'unknown';
    await rateLimiter.consume(key);
    next();
  } catch (rej) {
    logger.warn('Rate limit exceeded', { ip: req.ip });
    res.status(429).json({
      error: 'Too many requests',
      retryAfter: Math.round(rej.msBeforeNext / 1000),
    });
  }
};

router.use(rateLimitMiddleware);

router.get('/search', async (req: Request, res: Response) => {
  try {
    const { q, type = 'all', category, price_min, price_max, rating_min, sort, limit = '20', offset = '0' } = req.query;

    if (!q || typeof q !== 'string') {
      return res.status(400).json({
        error: 'Missing required parameter: q (search query)',
      });
    }

    const validation = rowLevelSecurity.validateSearchQuery(q);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const sanitizedQuery = rowLevelSecurity.sanitizeQuery(q);
    const user = extractUserFromRequest(req);

    const filters: any = {};
    if (category) {
      filters.category = Array.isArray(category) ? category : [category];
    }
    if (price_min) filters.priceMin = parseFloat(price_min as string);
    if (price_max) filters.priceMax = parseFloat(price_max as string);
    if (rating_min) filters.ratingMin = parseFloat(rating_min as string);

    if (req.headers['x-lat'] && req.headers['x-lon'] && req.headers['x-distance']) {
      filters.location = {
        lat: parseFloat(req.headers['x-lat'] as string),
        lon: parseFloat(req.headers['x-lon'] as string),
        distance: req.headers['x-distance'] as string,
      };
    }

    const result = await searchService.search({
      query: sanitizedQuery,
      type: type as any,
      filters,
      sort: sort as string,
      limit: parseInt(limit as string, 10),
      offset: parseInt(offset as string, 10),
      userId: user?.id,
      userRole: user?.role,
    });

    if (user) {
      rowLevelSecurity.auditLog('search', user, { query: sanitizedQuery, resultCount: result.total });
    }

    res.json({
      results: result.results.map((r) => rowLevelSecurity.maskSensitiveFields(r, user || { id: '', role: 'customer', permissions: [] })),
      total: result.total,
      maxScore: result.maxScore,
      took: result.took,
    });
  } catch (error) {
    logger.error('Search API error', { error });
    res.status(500).json({
      error: 'Internal server error',
      message: config.app.env === 'development' ? (error as Error).message : undefined,
    });
  }
});

router.get('/search/suggestions', async (req: Request, res: Response) => {
  try {
    const { q, type = 'parts', limit = '10' } = req.query;

    if (!q || typeof q !== 'string') {
      return res.status(400).json({
        error: 'Missing required parameter: q (partial query)',
      });
    }

    const suggestions = await searchService.getSuggestions(
      q,
      type as string,
      parseInt(limit as string, 10)
    );

    res.json({
      suggestions,
    });
  } catch (error) {
    logger.error('Suggestions API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/search/completions', async (req: Request, res: Response) => {
  try {
    const { q, type = 'parts', limit = '10' } = req.query;

    if (!q || typeof q !== 'string') {
      return res.status(400).json({
        error: 'Missing required parameter: q (prefix)',
      });
    }

    const completions = await searchService.getCompletionSuggestions(
      q,
      type as string,
      parseInt(limit as string, 10)
    );

    res.json({
      completions,
    });
  } catch (error) {
    logger.error('Completions API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/search/facets', async (req: Request, res: Response) => {
  try {
    const { q = '', type = 'parts', facet } = req.query;

    const facetFields = facet ? [facet as string] : ['category', 'manufacturer', 'brand', 'availability', 'tags'];

    const facets = await searchService.getFacets(q as string, type as string, facetFields);

    res.json({
      facets,
    });
  } catch (error) {
    logger.error('Facets API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/search/trending', async (req: Request, res: Response) => {
  try {
    const { type = 'parts', timerange = 'last_day', limit = '10' } = req.query;

    const trending = await searchService.getTrending(
      type as string,
      timerange as any,
      parseInt(limit as string, 10)
    );

    res.json({
      trending: trending.map((t) => rowLevelSecurity.maskSensitiveFields(t, { id: '', role: 'customer', permissions: [] })),
    });
  } catch (error) {
    logger.error('Trending API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/search/similar/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { type = 'parts', limit = '5' } = req.query;

    const similar = await searchService.getMoreLikeThis(
      id,
      type as string,
      parseInt(limit as string, 10)
    );

    res.json({
      similar,
    });
  } catch (error) {
    logger.error('Similar items API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/search/geo', async (req: Request, res: Response) => {
  try {
    const { q = '', lat, lon, distance = '50mi', type = 'all' } = req.query;

    if (!lat || !lon) {
      return res.status(400).json({
        error: 'Missing required parameters: lat and lon',
      });
    }

    const results = await searchService.geographicSearch(
      q as string,
      { lat: parseFloat(lat as string), lon: parseFloat(lon as string) },
      distance as string,
      type as string
    );

    res.json({
      results,
      count: results.length,
    });
  } catch (error) {
    logger.error('Geographic search API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.post('/search/click', async (req: Request, res: Response) => {
  try {
    const { searchId, resultId, resultType, rank } = req.body;
    const user = extractUserFromRequest(req);

    if (!searchId || !resultId || !resultType || rank === undefined) {
      return res.status(400).json({
        error: 'Missing required fields: searchId, resultId, resultType, rank',
      });
    }

    await searchAnalytics.recordClick(searchId, resultId, resultType, rank, user?.id);

    res.json({ success: true });
  } catch (error) {
    logger.error('Click tracking API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/admin/analytics', async (req: Request, res: Response) => {
  try {
    const { timerange = 'day' } = req.query;
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const metrics = searchAnalytics.getMetrics(timerange as any);

    res.json({
      metrics,
    });
  } catch (error) {
    logger.error('Analytics API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/admin/slow-queries', async (req: Request, res: Response) => {
  try {
    const { threshold = '1000', limit = '20' } = req.query;
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const slowQueries = searchAnalytics.getSlowQueries(
      parseInt(threshold as string, 10),
      parseInt(limit as string, 10)
    );

    res.json({
      slowQueries,
    });
  } catch (error) {
    logger.error('Slow queries API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/admin/zero-results', async (req: Request, res: Response) => {
  try {
    const { limit = '10' } = req.query;
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const zeroResultQueries = searchAnalytics.getZeroResultQueries(parseInt(limit as string, 10));

    res.json({
      zeroResultQueries,
    });
  } catch (error) {
    logger.error('Zero results API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/admin/cache/stats', async (req: Request, res: Response) => {
  try {
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const { searchCache } = await import('../search/search-cache');
    const stats = await searchCache.getStats();

    res.json({
      stats,
    });
  } catch (error) {
    logger.error('Cache stats API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.post('/admin/cache/clear', async (req: Request, res: Response) => {
  try {
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const { searchCache } = await import('../search/search-cache');
    await searchCache.clear();

    res.json({ success: true });
  } catch (error) {
    logger.error('Cache clear API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.get('/admin/index/health', async (req: Request, res: Response) => {
  try {
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const { indexManager } = await import('../elasticsearch/index-manager');
    const [health, indexesInfo, indicesStats] = await Promise.all([
      indexManager.getClusterHealth(),
      indexManager.getAllIndexesInfo(),
      indexManager.getIndicesStats(),
    ]);

    res.json({
      health,
      indexes: indexesInfo,
      stats: indicesStats,
    });
  } catch (error) {
    logger.error('Index health API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.post('/admin/index/reindex/:index', async (req: Request, res: Response) => {
  try {
    const { index } = req.params;
    const user = extractUserFromRequest(req);

    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden: Admin access required',
      });
    }

    const { indexManager } = await import('../elasticsearch/index-manager');
    const newIndex = await indexManager.reindexWithZeroDowntime(index);

    res.json({
      success: true,
      newIndex,
      message: 'Reindexing started',
    });
  } catch (error) {
    logger.error('Index reindex API error', { error });
    res.status(500).json({
      error: 'Internal server error',
    });
  }
});

export default router;
