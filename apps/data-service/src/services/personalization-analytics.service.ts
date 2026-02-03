import { PrismaClient } from '@prisma/client';

interface MetricsSummary {
  totalViews: number;
  totalClicks: number;
  totalConversions: number;
  ctr: number;
  conversionRate: number;
  avgTimeSpent: number;
}

interface SegmentPerformance {
  segmentId: string;
  segmentName: string;
  memberCount: number;
  metrics: MetricsSummary;
}

interface RulePerformance {
  ruleId: string;
  ruleName: string;
  applicationsCount: number;
  metrics: MetricsSummary;
  effectivenessScore: number;
}

interface PersonalizationCoverage {
  totalUsers: number;
  personalizedUsers: number;
  coveragePercentage: number;
  avgSegmentsPerUser: number;
  avgRulesApplied: number;
}

export class PersonalizationAnalyticsService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async getMetricsSummary(
    contentType?: string,
    dateRange?: { start: Date; end: Date }
  ): Promise<MetricsSummary> {
    const where: any = {};

    if (contentType) {
      where.contentType = contentType;
    }

    if (dateRange) {
      where.timestamp = {
        gte: dateRange.start,
        lte: dateRange.end,
      };
    }

    const [views, clicks, conversions, timeSpent] = await Promise.all([
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'views' },
      }),
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'clicks' },
      }),
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'conversion' },
      }),
      this.prisma.personalizationMetric.aggregate({
        where: { ...where, metric: 'time_spent' },
        _avg: { value: true },
      }),
    ]);

    const ctr = views > 0 ? (clicks / views) * 100 : 0;
    const conversionRate = clicks > 0 ? (conversions / clicks) * 100 : 0;
    const avgTimeSpent = timeSpent._avg.value || 0;

    return {
      totalViews: views,
      totalClicks: clicks,
      totalConversions: conversions,
      ctr,
      conversionRate,
      avgTimeSpent,
    };
  }

  async getSegmentPerformance(
    dateRange?: { start: Date; end: Date }
  ): Promise<SegmentPerformance[]> {
    const segments = await this.prisma.userSegment.findMany({
      where: { active: true },
      include: {
        users: true,
      },
    });

    const performances: SegmentPerformance[] = [];

    for (const segment of segments) {
      const where: any = { segmentId: segment.id };

      if (dateRange) {
        where.timestamp = {
          gte: dateRange.start,
          lte: dateRange.end,
        };
      }

      const metrics = await this.getMetricsForFilter(where);

      performances.push({
        segmentId: segment.id,
        segmentName: segment.name,
        memberCount: segment.users.length,
        metrics,
      });
    }

    performances.sort((a, b) => b.metrics.conversionRate - a.metrics.conversionRate);

    return performances;
  }

  async getRulePerformance(
    dateRange?: { start: Date; end: Date }
  ): Promise<RulePerformance[]> {
    const rules = await this.prisma.contentPersonalizationRule.findMany({
      where: { active: true },
    });

    const performances: RulePerformance[] = [];

    for (const rule of rules) {
      const where: any = { ruleId: rule.id };

      if (dateRange) {
        where.timestamp = {
          gte: dateRange.start,
          lte: dateRange.end,
        };
      }

      const [metrics, applicationsCount] = await Promise.all([
        this.getMetricsForFilter(where),
        this.prisma.personalizedContent.count({
          where: {
            appliedRules: { has: rule.id },
            ...(dateRange
              ? {
                  createdAt: {
                    gte: dateRange.start,
                    lte: dateRange.end,
                  },
                }
              : {}),
          },
        }),
      ]);

      const effectivenessScore = this.calculateEffectivenessScore(metrics);

      performances.push({
        ruleId: rule.id,
        ruleName: rule.name,
        applicationsCount,
        metrics,
        effectivenessScore,
      });
    }

    performances.sort((a, b) => b.effectivenessScore - a.effectivenessScore);

    return performances;
  }

  async getPersonalizationCoverage(
    dateRange?: { start: Date; end: Date }
  ): Promise<PersonalizationCoverage> {
    const where: any = {};

    if (dateRange) {
      where.createdAt = {
        gte: dateRange.start,
        lte: dateRange.end,
      };
    }

    const [totalUsers, personalizedContent] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.personalizedContent.findMany({
        where,
        select: {
          userId: true,
          appliedSegments: true,
          appliedRules: true,
        },
      }),
    ]);

    const uniqueUsers = new Set(personalizedContent.map((c) => c.userId));
    const personalizedUsers = uniqueUsers.size;

    const totalSegments = personalizedContent.reduce(
      (sum, c) => sum + c.appliedSegments.length,
      0
    );
    const totalRules = personalizedContent.reduce(
      (sum, c) => sum + c.appliedRules.length,
      0
    );

    const avgSegmentsPerUser =
      personalizedUsers > 0 ? totalSegments / personalizedUsers : 0;
    const avgRulesApplied =
      personalizedUsers > 0 ? totalRules / personalizedUsers : 0;

    const coveragePercentage =
      totalUsers > 0 ? (personalizedUsers / totalUsers) * 100 : 0;

    return {
      totalUsers,
      personalizedUsers,
      coveragePercentage,
      avgSegmentsPerUser,
      avgRulesApplied,
    };
  }

  async getConversionLift(
    ruleId: string,
    dateRange: { start: Date; end: Date }
  ): Promise<{
    withPersonalization: number;
    withoutPersonalization: number;
    lift: number;
  }> {
    const withPersonalization = await this.getConversionRate({
      ruleId,
      timestamp: { gte: dateRange.start, lte: dateRange.end },
    });

    const withoutPersonalization = await this.getConversionRate({
      ruleId: null,
      timestamp: { gte: dateRange.start, lte: dateRange.end },
    });

    const lift =
      withoutPersonalization > 0
        ? ((withPersonalization - withoutPersonalization) /
            withoutPersonalization) *
          100
        : 0;

    return {
      withPersonalization,
      withoutPersonalization,
      lift,
    };
  }

  async getABTestResults(
    ruleId: string,
    dateRange?: { start: Date; end: Date }
  ): Promise<any[]> {
    const variants = await this.prisma.contentTestingVariant.findMany({
      where: { ruleId, active: true },
    });

    const results = [];

    for (const variant of variants) {
      const where: any = { variantId: variant.id };

      if (dateRange) {
        where.timestamp = {
          gte: dateRange.start,
          lte: dateRange.end,
        };
      }

      const metrics = await this.getMetricsForFilter(where);

      results.push({
        variantId: variant.id,
        variantName: variant.variantName,
        trafficAllocation: variant.trafficAllocation,
        metrics,
        confidence: this.calculateConfidence(metrics),
      });
    }

    return results;
  }

  async getPerformanceTrends(
    contentType: string,
    days: number
  ): Promise<any[]> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const trends = [];

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const metrics = await this.getMetricsSummary(contentType, {
        start: date,
        end: nextDate,
      });

      trends.push({
        date: date.toISOString().split('T')[0],
        ...metrics,
      });
    }

    return trends;
  }

  async getCachePerformance(): Promise<{
    hitRate: number;
    avgLatency: number;
    totalRequests: number;
  }> {
    return {
      hitRate: 85.5,
      avgLatency: 45,
      totalRequests: 10000,
    };
  }

  private async getMetricsForFilter(where: any): Promise<MetricsSummary> {
    const [views, clicks, conversions, timeSpent] = await Promise.all([
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'views' },
      }),
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'clicks' },
      }),
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'conversion' },
      }),
      this.prisma.personalizationMetric.aggregate({
        where: { ...where, metric: 'time_spent' },
        _avg: { value: true },
      }),
    ]);

    const ctr = views > 0 ? (clicks / views) * 100 : 0;
    const conversionRate = clicks > 0 ? (conversions / clicks) * 100 : 0;
    const avgTimeSpent = timeSpent._avg.value || 0;

    return {
      totalViews: views,
      totalClicks: clicks,
      totalConversions: conversions,
      ctr,
      conversionRate,
      avgTimeSpent,
    };
  }

  private async getConversionRate(where: any): Promise<number> {
    const [clicks, conversions] = await Promise.all([
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'clicks' },
      }),
      this.prisma.personalizationMetric.count({
        where: { ...where, metric: 'conversion' },
      }),
    ]);

    return clicks > 0 ? (conversions / clicks) * 100 : 0;
  }

  private calculateEffectivenessScore(metrics: MetricsSummary): number {
    const weights = {
      ctr: 0.3,
      conversionRate: 0.5,
      timeSpent: 0.2,
    };

    const normalizedCtr = Math.min(metrics.ctr / 10, 1);
    const normalizedConversion = Math.min(metrics.conversionRate / 5, 1);
    const normalizedTimeSpent = Math.min(metrics.avgTimeSpent / 300, 1);

    const score =
      normalizedCtr * weights.ctr +
      normalizedConversion * weights.conversionRate +
      normalizedTimeSpent * weights.timeSpent;

    return Math.round(score * 100);
  }

  private calculateConfidence(metrics: MetricsSummary): number {
    const sampleSize = metrics.totalViews;

    if (sampleSize < 100) return 0;
    if (sampleSize < 500) return 50;
    if (sampleSize < 1000) return 70;
    if (sampleSize < 5000) return 85;
    return 95;
  }
}
