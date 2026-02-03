import { InteractionTrackingService } from "../services/interaction-tracking.service";
import { RecommendationEngine, PartSummary, UserProfile } from "../services/recommendation.service";
import { RecommendationTypesService } from "../services/recommendation-types.service";
import { RecommendationAnalyticsService } from "../services/recommendation-analytics.service";

export type Request = {
  body?: Record<string, any>;
  query?: Record<string, any>;
  params?: Record<string, string>;
};

export type Response<T> = {
  status: number;
  data: T;
};

const recommendationEngine = new RecommendationEngine();
const interactionTrackingService = new InteractionTrackingService();
const recommendationTypesService = new RecommendationTypesService();
const analyticsService = new RecommendationAnalyticsService();

const sampleParts: PartSummary[] = [];

export const RecommendationRoutes = {
  personalized: (req: Request): Response<any> => {
    const { userId, limit, includeReason, profile } = req.body ?? {};
    if (!userId || !profile) {
      return { status: 400, data: { message: "userId and profile are required" } };
    }
    const recommendations = recommendationEngine.generatePersonalizedRecommendations(profile as UserProfile, sampleParts, limit);
    analyticsService.recordImpression(recommendations);
    return {
      status: 200,
      data: recommendations.map((rec) => ({
        ...rec,
        reason: includeReason ? rec.reason : undefined,
      })),
    };
  },
  category: (req: Request): Response<any> => {
    const { vehicleType, category, limit } = req.body ?? {};
    if (!vehicleType || !category) {
      return { status: 400, data: { message: "vehicleType and category are required" } };
    }
    const items = recommendationEngine.popularityBased({ userId: "", vehicleType, preferences: { categories: [] } }, sampleParts);
    const recommendations = recommendationTypesService.getCategoryRecommendations(items, category).slice(0, limit ?? 10);
    return { status: 200, data: recommendations };
  },
  similarParts: (req: Request): Response<any> => {
    const { partId, limit } = req.body ?? {};
    if (!partId) {
      return { status: 400, data: { message: "partId is required" } };
    }
    const items = recommendationTypesService.getSimilarRecommendations(
      recommendationEngine.popularityBased({ userId: "", vehicleType: "", preferences: { categories: [] } }, sampleParts),
      partId
    );
    return { status: 200, data: items.slice(0, limit ?? 10) };
  },
  bundle: (req: Request): Response<any> => {
    const { partIds, limit } = req.body ?? {};
    if (!Array.isArray(partIds)) {
      return { status: 400, data: { message: "partIds must be an array" } };
    }
    const items = recommendationTypesService.getBundleRecommendations(
      recommendationEngine.popularityBased({ userId: "", vehicleType: "", preferences: { categories: [] } }, sampleParts),
      partIds
    );
    return { status: 200, data: items.slice(0, limit ?? 10) };
  },
  trending: (req: Request): Response<any> => {
    const { vehicleType, limit } = req.query ?? {};
    if (!vehicleType) {
      return { status: 400, data: { message: "vehicleType is required" } };
    }
    const items = recommendationEngine.popularityBased({ userId: "", vehicleType, preferences: { categories: [] } }, sampleParts);
    return { status: 200, data: items.slice(0, limit ?? 10) };
  },
  maintenance: (req: Request): Response<any> => {
    const { userId, vehicleAge, mileage } = req.body ?? {};
    if (!userId || vehicleAge === undefined || mileage === undefined) {
      return { status: 400, data: { message: "userId, vehicleAge, and mileage are required" } };
    }
    const items = recommendationTypesService.getMaintenanceRecommendations(
      recommendationEngine.popularityBased({ userId, vehicleType: "", preferences: { categories: [] } }, sampleParts)
    );
    return { status: 200, data: items };
  },
  trackInteraction: (req: Request): Response<any> => {
    const { userId, type, partId, searchQuery, metadata } = req.body ?? {};
    if (!userId || !type) {
      return { status: 400, data: { message: "userId and type are required" } };
    }
    const interaction = interactionTrackingService.trackInteraction({
      userId,
      interactionType: type,
      partId,
      searchQuery,
      metadata,
    });
    if (!interaction) {
      return { status: 403, data: { message: "User consent required" } };
    }
    return { status: 200, data: interaction };
  },
  userInteractions: (req: Request): Response<any> => {
    const { userId } = req.params ?? {};
    if (!userId) {
      return { status: 400, data: { message: "userId is required" } };
    }
    const interactions = interactionTrackingService.getUserInteractions({ userId });
    return { status: 200, data: interactions };
  },
  trackRecommendationEngagement: (req: Request): Response<any> => {
    const { id } = req.params ?? {};
    const { action } = req.body ?? {};
    if (!id || !action) {
      return { status: 400, data: { message: "id and action are required" } };
    }
    if (action === "click") {
      analyticsService.recordClick("hybrid");
    }
    if (action === "convert") {
      analyticsService.recordConversion("hybrid");
    }
    return { status: 200, data: { id, action } };
  },
  analytics: (req: Request): Response<any> => {
    const { algorithmType } = req.query ?? {};
    const snapshot = analyticsService.getSnapshot();
    const filtered = algorithmType ? snapshot.filter((item) => item.algorithmType === algorithmType) : snapshot;
    return { status: 200, data: filtered };
  },
};
