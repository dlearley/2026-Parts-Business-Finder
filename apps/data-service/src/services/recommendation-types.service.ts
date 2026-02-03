export type RecommendationType =
  | "personalized"
  | "category"
  | "seasonal"
  | "bundle"
  | "trending"
  | "similar"
  | "maintenance"
  | "upgrade";

export type RecommendationItem = {
  partId: string;
  score: number;
  confidence: number;
  reason?: string;
  metadata?: Record<string, unknown>;
};

export class RecommendationTypesService {
  getPersonalizedRecommendations(items: RecommendationItem[]): RecommendationItem[] {
    return items.sort((a, b) => b.score - a.score).slice(0, 10);
  }

  getCategoryRecommendations(items: RecommendationItem[], category: string): RecommendationItem[] {
    return items
      .filter((item) => item.metadata?.category === category)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getSeasonalRecommendations(items: RecommendationItem[], season: string): RecommendationItem[] {
    return items
      .filter((item) => item.metadata?.season === season)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getBundleRecommendations(items: RecommendationItem[], partIds: string[]): RecommendationItem[] {
    return items
      .filter((item) => partIds.includes(item.metadata?.bundleRoot as string))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getTrendingRecommendations(items: RecommendationItem[]): RecommendationItem[] {
    return items.sort((a, b) => b.confidence - a.confidence).slice(0, 10);
  }

  getSimilarRecommendations(items: RecommendationItem[], basePartId: string): RecommendationItem[] {
    return items
      .filter((item) => item.metadata?.similarTo === basePartId)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getMaintenanceRecommendations(items: RecommendationItem[]): RecommendationItem[] {
    return items
      .filter((item) => item.metadata?.maintenance === true)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getUpgradeRecommendations(items: RecommendationItem[]): RecommendationItem[] {
    return items
      .filter((item) => item.metadata?.upgrade === true)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }
}
