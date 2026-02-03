import { RecommendationResult } from "./recommendation.service";

export type RecommendationAnalyticsSnapshot = {
  algorithmType: string;
  impressions: number;
  clicks: number;
  conversions: number;
  averageConfidence: number;
};

export class RecommendationAnalyticsService {
  private impressions = new Map<string, number>();
  private clicks = new Map<string, number>();
  private conversions = new Map<string, number>();
  private confidenceSum = new Map<string, number>();

  recordImpression(recommendations: RecommendationResult[]): void {
    recommendations.forEach((rec) => {
      this.impressions.set(rec.algorithmType, (this.impressions.get(rec.algorithmType) ?? 0) + 1);
      this.confidenceSum.set(rec.algorithmType, (this.confidenceSum.get(rec.algorithmType) ?? 0) + rec.confidence);
    });
  }

  recordClick(algorithmType: string): void {
    this.clicks.set(algorithmType, (this.clicks.get(algorithmType) ?? 0) + 1);
  }

  recordConversion(algorithmType: string): void {
    this.conversions.set(algorithmType, (this.conversions.get(algorithmType) ?? 0) + 1);
  }

  getSnapshot(): RecommendationAnalyticsSnapshot[] {
    const algorithms = new Set([
      ...this.impressions.keys(),
      ...this.clicks.keys(),
      ...this.conversions.keys(),
    ]);

    return Array.from(algorithms).map((algorithmType) => {
      const impressions = this.impressions.get(algorithmType) ?? 0;
      const clicks = this.clicks.get(algorithmType) ?? 0;
      const conversions = this.conversions.get(algorithmType) ?? 0;
      const confidenceSum = this.confidenceSum.get(algorithmType) ?? 0;
      const averageConfidence = impressions === 0 ? 0 : confidenceSum / impressions;
      return {
        algorithmType,
        impressions,
        clicks,
        conversions,
        averageConfidence,
      };
    });
  }
}
