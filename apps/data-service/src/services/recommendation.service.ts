import { RecommendationCache } from "../cache/recommendation.cache";
import { InteractionTrackingService, UserInteraction } from "./interaction-tracking.service";

export type PartSummary = {
  id: string;
  name: string;
  category: string;
  vehicleType: string;
  make?: string;
  model?: string;
  price: number;
};

export type UserProfile = {
  userId: string;
  vehicleType: string;
  make?: string;
  model?: string;
  preferences: {
    categories: string[];
    makes?: string[];
    budgetRange?: [number, number];
  };
};

export type RecommendationResult = {
  part: PartSummary;
  algorithmType: string;
  score: number;
  confidence: number;
  reason?: string;
};

export type RecommendationConfig = {
  contentWeight: number;
  collaborativeWeight: number;
  trendingWeight: number;
  seasonalWeight: number;
};

export class RecommendationEngine {
  private cache: RecommendationCache;
  private interactions: InteractionTrackingService;

  constructor(cache = new RecommendationCache(), interactions = new InteractionTrackingService()) {
    this.cache = cache;
    this.interactions = interactions;
  }

  generatePersonalizedRecommendations(
    profile: UserProfile,
    parts: PartSummary[],
    limit = 10
  ): RecommendationResult[] {
    const cacheKey = this.cache.buildKey("personalized", profile.userId);
    const cached = this.cache.get<RecommendationResult[]>(cacheKey);
    if (cached) {
      return cached.slice(0, limit);
    }

    const contentBased = this.contentBasedFiltering(profile, parts);
    const collaborative = this.collaborativeFiltering(profile.userId, parts);
    const trending = this.popularityBased(profile, parts);
    const hybrid = this.hybridFiltering(contentBased, collaborative, trending);
    const ranked = hybrid.sort((a, b) => b.score - a.score).slice(0, limit);

    this.cache.set(cacheKey, ranked, 3600);
    return ranked;
  }

  generateRealTimeRecommendations(userId: string, parts: PartSummary[], limit = 10): RecommendationResult[] {
    const recentInteractions = this.interactions.getUserInteractions({ userId, limit: 20 });
    const interactedPartIds = new Set(recentInteractions.map((interaction) => interaction.partId).filter(Boolean));
    const filtered = parts.filter((part) => !interactedPartIds.has(part.id));
    return filtered
      .map((part) => ({
        part,
        algorithmType: "realtime",
        score: 60,
        confidence: 60,
        reason: "Based on your recent activity",
      }))
      .slice(0, limit);
  }

  generateBatchRecommendations(profiles: UserProfile[], parts: PartSummary[]): Map<string, RecommendationResult[]> {
    const output = new Map<string, RecommendationResult[]>();
    profiles.forEach((profile) => {
      output.set(profile.userId, this.generatePersonalizedRecommendations(profile, parts));
    });
    return output;
  }

  contentBasedFiltering(profile: UserProfile, parts: PartSummary[]): RecommendationResult[] {
    return parts.map((part) => {
      let score = 0;
      if (part.vehicleType === profile.vehicleType) {
        score += 30;
      }
      if (profile.preferences.categories.includes(part.category)) {
        score += 25;
      }
      if (profile.make && part.make === profile.make) {
        score += 15;
      }
      if (profile.model && part.model === profile.model) {
        score += 10;
      }
      if (profile.preferences.makes?.includes(part.make ?? "")) {
        score += 5;
      }
      if (profile.preferences.budgetRange) {
        const [min, max] = profile.preferences.budgetRange;
        if (part.price >= min && part.price <= max) {
          score += 15;
        }
      }
      return {
        part,
        algorithmType: "content_based",
        score,
        confidence: Math.min(100, score + 10),
        reason: "Matches your vehicle and preferences",
      };
    });
  }

  collaborativeFiltering(userId: string, parts: PartSummary[]): RecommendationResult[] {
    const interactions = this.interactions.getUserInteractions({ userId, limit: 50 });
    const viewedCategories = this.aggregateCategories(interactions);
    return parts.map((part) => {
      const score = (viewedCategories.get(part.category) ?? 0) * 10;
      return {
        part,
        algorithmType: "collaborative",
        score,
        confidence: Math.min(100, score + 20),
        reason: "Popular with similar users",
      };
    });
  }

  popularityBased(profile: UserProfile, parts: PartSummary[]): RecommendationResult[] {
    return parts.map((part) => {
      const score = part.vehicleType === profile.vehicleType ? 50 : 20;
      return {
        part,
        algorithmType: "trending",
        score,
        confidence: Math.min(100, score + 20),
        reason: "Trending in your segment",
      };
    });
  }

  seasonalTrending(parts: PartSummary[], season: string): RecommendationResult[] {
    return parts.map((part) => ({
      part,
      algorithmType: "seasonal",
      score: season === "winter" ? 55 : 45,
      confidence: season === "winter" ? 70 : 60,
      reason: `Seasonal picks for ${season}`,
    }));
  }

  hybridFiltering(
    contentBased: RecommendationResult[],
    collaborative: RecommendationResult[],
    trending: RecommendationResult[],
    config: RecommendationConfig = {
      contentWeight: 0.5,
      collaborativeWeight: 0.3,
      trendingWeight: 0.15,
      seasonalWeight: 0.05,
    }
  ): RecommendationResult[] {
    const resultMap = new Map<string, RecommendationResult>();

    const merge = (items: RecommendationResult[], weight: number) => {
      items.forEach((item) => {
        const existing = resultMap.get(item.part.id);
        const weightedScore = item.score * weight;
        if (!existing) {
          resultMap.set(item.part.id, {
            ...item,
            algorithmType: "hybrid",
            score: weightedScore,
            confidence: Math.min(100, item.confidence * weight + 40),
            reason: "Combined recommendation signals",
          });
        } else {
          existing.score += weightedScore;
          existing.confidence = Math.min(100, existing.confidence + item.confidence * weight);
        }
      });
    };

    merge(contentBased, config.contentWeight);
    merge(collaborative, config.collaborativeWeight);
    merge(trending, config.trendingWeight);

    return Array.from(resultMap.values());
  }

  private aggregateCategories(interactions: UserInteraction[]): Map<string, number> {
    const counts = new Map<string, number>();
    interactions.forEach((interaction) => {
      if (!interaction.metadata?.category) {
        return;
      }
      const category = String(interaction.metadata.category);
      counts.set(category, (counts.get(category) ?? 0) + 1);
    });
    return counts;
  }
}
