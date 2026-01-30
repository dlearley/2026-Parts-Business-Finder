import type { Part, BrowseHistory, Favorite } from '@prisma/client';

export type RecommendationType =
  | 'similar'
  | 'complementary'
  | 'popular'
  | 'trending'
  | 'new'
  | 'viewed'
  | 'vendor_based';

export interface Recommendation {
  partId: string;
  type: RecommendationType;
  score: number;
  reason?: string;
}

export interface PartWithRelations extends Part {
  category?: { id: string; name: string };
  manufacturer?: { id: string; name: string } | null;
  vendorOffers?: Array<{
    price: number;
    stockStatus: string;
    vendor: { id: string; name: string; averageRating: number };
  }>;
}

// Content-based filtering: recommend parts with similar specifications
export function getSimilarParts(
  targetPart: PartWithRelations,
  allParts: PartWithRelations[],
  limit: number = 5
): Recommendation[] {
  const targetSpecs = parseSpecifications(targetPart.specifications);
  const targetCategory = targetPart.categoryId;
  const targetManufacturer = targetPart.manufacturerId;

  const scored = allParts
    .filter((p) => p.id !== targetPart.id)
    .map((part) => {
      let score = 0;

      // Same category: +30 points
      if (part.categoryId === targetCategory) {
        score += 30;
      }

      // Same manufacturer: +10 points
      if (part.manufacturerId === targetManufacturer) {
        score += 10;
      }

      // Specification similarity
      const partSpecs = parseSpecifications(part.specifications);
      const specScore = calculateSpecSimilarity(targetSpecs, partSpecs);
      score += specScore * 40;

      // Price proximity (if similar price range)
      const targetPrice = getMinPrice(targetPart);
      const partPrice = getMinPrice(part);
      if (targetPrice && partPrice) {
        const priceDiff = Math.abs(targetPrice - partPrice) / targetPrice;
        if (priceDiff < 0.2) score += 10;
        else if (priceDiff < 0.5) score += 5;
      }

      return {
        partId: part.id,
        type: 'similar' as RecommendationType,
        score,
        reason: 'Similar specifications',
      };
    })
    .filter((r) => r.score > 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}

// Get complementary parts (accessories, related items)
export function getComplementaryParts(
  targetPart: PartWithRelations,
  allParts: PartWithRelations[],
  relationMap: Map<string, string[]>,
  limit: number = 5
): Recommendation[] {
  const relatedIds = relationMap.get(targetPart.id) || [];

  const recommendations: Recommendation[] = [];
  for (const id of relatedIds) {
    const part = allParts.find((p) => p.id === id);
    if (part) {
      recommendations.push({
        partId: part.id,
        type: 'complementary' as RecommendationType,
        score: 80,
        reason: 'Frequently bought together',
      });
    }
    if (recommendations.length >= limit) break;
  }

  return recommendations;
}

// Popularity-based recommendations
export function getPopularParts(
  allParts: PartWithRelations[],
  viewCounts: Map<string, number>,
  limit: number = 10
): Recommendation[] {
  return allParts
    .map((part) => {
      const views = viewCounts.get(part.id) || 0;
      return {
        partId: part.id,
        type: 'popular' as RecommendationType,
        score: views,
        reason: 'Popular this month',
      };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Trending parts (recent popularity spike)
export function getTrendingParts(
  recentViews: Map<string, number>,
  historicalViews: Map<string, number>,
  allParts: PartWithRelations[],
  limit: number = 10
): Recommendation[] {
  return allParts
    .map((part) => {
      const recent = recentViews.get(part.id) || 0;
      const historical = historicalViews.get(part.id) || 1;

      // Calculate trend score (recent views vs historical average)
      const trendScore = (recent * 7) / (historical || 1);

      return {
        partId: part.id,
        type: 'trending' as RecommendationType,
        score: trendScore * 100,
        reason: 'Trending this week',
      };
    })
    .filter((r) => r.score > 100)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Collaborative filtering: users who viewed X also viewed Y
export function getCollaborativeRecommendations(
  userHistory: BrowseHistory[],
  allUserHistories: Map<string, BrowseHistory[]>,
  allParts: PartWithRelations[],
  limit: number = 10
): Recommendation[] {
  const userPartIds = new Set(userHistory.map((h) => h.partId));
  const coViewCounts = new Map<string, number>();

  // Find users with similar browsing history
  const entries = Array.from(allUserHistories.entries());
  for (const [_userId, history] of entries) {
    const historyPartIds = new Set(history.map((h) => h.partId));
    const userPartIdsArray = Array.from(userPartIds);
    const intersection = userPartIdsArray.filter((id) => historyPartIds.has(id));

    // If significant overlap, count their other viewed parts
    if (intersection.length >= 2) {
      for (const h of history) {
        if (!userPartIds.has(h.partId)) {
          coViewCounts.set(h.partId, (coViewCounts.get(h.partId) || 0) + 1);
        }
      }
    }
  }

  return Array.from(coViewCounts.entries())
    .map(([partId, count]) => ({
      partId,
      type: 'viewed' as RecommendationType,
      score: count * 10,
      reason: 'Users like you also viewed',
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Hybrid recommendations combining multiple signals
export function getHybridRecommendations(
  targetPart: PartWithRelations | null,
  userHistory: BrowseHistory[],
  userFavorites: Favorite[],
  allParts: PartWithRelations[],
  options: {
    viewCounts?: Map<string, number>;
    relationMap?: Map<string, string[]>;
    limit?: number;
  } = {}
): Recommendation[] {
  const { viewCounts = new Map(), relationMap = new Map(), limit = 10 } = options;

  const allRecommendations: Recommendation[] = [];
  const seenPartIds = new Set<string>();

  // If viewing a specific part, get similar and complementary
  if (targetPart) {
    const similar = getSimilarParts(targetPart, allParts, 5);
    const complementary = getComplementaryParts(targetPart, allParts, relationMap, 3);

    for (const rec of [...similar, ...complementary]) {
      if (!seenPartIds.has(rec.partId)) {
        seenPartIds.add(rec.partId);
        allRecommendations.push(rec);
      }
    }
  }

  // Add popular items
  const popular = getPopularParts(allParts, viewCounts, 5);
  for (const rec of popular) {
    if (!seenPartIds.has(rec.partId)) {
      seenPartIds.add(rec.partId);
      allRecommendations.push({ ...rec, score: rec.score * 0.7 });
    }
  }

  // Re-rank based on user preferences (if they have history)
  if (userHistory.length > 0 || userFavorites.length > 0) {
    const favoriteCategories = new Set<string>();
    for (const f of userFavorites) {
      const part = allParts.find((p) => p.id === f.partId);
      if (part?.categoryId) {
        favoriteCategories.add(part.categoryId);
      }
    }

    for (const rec of allRecommendations) {
      const part = allParts.find((p) => p.id === rec.partId);
      if (part && favoriteCategories.has(part.categoryId)) {
        rec.score *= 1.2;
      }
    }
  }

  // Sort by final score and return
  return allRecommendations.sort((a, b) => b.score - a.score).slice(0, limit);
}

// Helper functions
function parseSpecifications(specs: string): Record<string, string> {
  try {
    return JSON.parse(specs);
  } catch {
    return {};
  }
}

function calculateSpecSimilarity(
  specs1: Record<string, string>,
  specs2: Record<string, string>
): number {
  const keys1 = Object.keys(specs1);
  const keys2 = Object.keys(specs2);
  const commonKeys = keys1.filter((k) => keys2.includes(k));

  if (commonKeys.length === 0) return 0;

  let matchCount = 0;
  for (const key of commonKeys) {
    if (specs1[key] === specs2[key]) {
      matchCount++;
    }
  }

  return matchCount / Math.max(keys1.length, keys2.length);
}

function getMinPrice(part: PartWithRelations): number | null {
  if (!part.vendorOffers || part.vendorOffers.length === 0) return null;
  return Math.min(...part.vendorOffers.map((o) => o.price));
}

// Time decay function for recency weighting
export function applyTimeDecay(score: number, timestamp: Date, halfLife: number = 7): number {
  const daysSince = (Date.now() - timestamp.getTime()) / (1000 * 60 * 60 * 24);
  const decay = Math.pow(0.5, daysSince / halfLife);
  return score * decay;
}

// A/B testing support for recommendations
export interface ABTestConfig {
  testId: string;
  variants: Array<{
    id: string;
    weight: number;
    algorithm: 'content' | 'collaborative' | 'hybrid' | 'popular';
  }>;
}

export function selectABVariant(config: ABTestConfig, userId: string): string {
  // Deterministic assignment based on user ID
  const hash = simpleHash(userId + config.testId);
  const normalizedHash = hash / 0xffffffff;

  let cumWeight = 0;
  for (const variant of config.variants) {
    cumWeight += variant.weight;
    if (normalizedHash < cumWeight) {
      return variant.id;
    }
  }

  return config.variants[config.variants.length - 1].id;
}

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}
