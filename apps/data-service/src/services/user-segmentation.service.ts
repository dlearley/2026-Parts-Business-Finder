import { PrismaClient } from '@prisma/client';
import { SegmentationEngine } from '../engine/segmentation-engine';

interface SegmentMembership {
  segmentId: string;
  segmentName: string;
  segmentType: string;
  score: number;
  memberSince: Date;
}

interface SegmentEvaluationResult {
  userId: string;
  segments: SegmentMembership[];
  evaluatedAt: Date;
}

export class UserSegmentationService {
  private prisma: PrismaClient;
  private segmentationEngine: SegmentationEngine;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.segmentationEngine = new SegmentationEngine(prisma);
  }

  async evaluateUserSegments(userId: string): Promise<SegmentEvaluationResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        preferences: true,
        vehicles: true,
        interactions: {
          orderBy: { timestamp: 'desc' },
          take: 100,
        },
      },
    });

    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    const activeSegments = await this.prisma.userSegment.findMany({
      where: { active: true },
    });

    const segmentMemberships: SegmentMembership[] = [];
    const now = new Date();

    for (const segment of activeSegments) {
      const evaluationResult = await this.segmentationEngine.evaluateSegment(
        user,
        segment
      );

      if (evaluationResult.matches) {
        segmentMemberships.push({
          segmentId: segment.id,
          segmentName: segment.name,
          segmentType: segment.segmentType,
          score: evaluationResult.score,
          memberSince: now,
        });

        await this.prisma.userSegmentMembership.upsert({
          where: {
            userId_segmentId: {
              userId,
              segmentId: segment.id,
            },
          },
          update: {
            score: evaluationResult.score,
            lastEvaluated: now,
          },
          create: {
            userId,
            segmentId: segment.id,
            score: evaluationResult.score,
            memberSince: now,
            lastEvaluated: now,
          },
        });
      } else {
        await this.prisma.userSegmentMembership.deleteMany({
          where: {
            userId,
            segmentId: segment.id,
          },
        });
      }
    }

    return {
      userId,
      segments: segmentMemberships,
      evaluatedAt: now,
    };
  }

  async bulkEvaluateSegments(userIds: string[]): Promise<SegmentEvaluationResult[]> {
    const results: SegmentEvaluationResult[] = [];

    for (const userId of userIds) {
      try {
        const result = await this.evaluateUserSegments(userId);
        results.push(result);
      } catch (error) {
        console.error(`Failed to evaluate segments for user ${userId}:`, error);
      }
    }

    return results;
  }

  async getUserSegments(userId: string): Promise<SegmentMembership[]> {
    const memberships = await this.prisma.userSegmentMembership.findMany({
      where: { userId },
      include: { segment: true },
      orderBy: { score: 'desc' },
    });

    return memberships.map((m) => ({
      segmentId: m.segmentId,
      segmentName: m.segment.name,
      segmentType: m.segment.segmentType,
      score: m.score || 0,
      memberSince: m.memberSince,
    }));
  }

  async getSegmentMembers(segmentId: string, limit = 100): Promise<string[]> {
    const memberships = await this.prisma.userSegmentMembership.findMany({
      where: { segmentId },
      orderBy: { score: 'desc' },
      take: limit,
      select: { userId: true },
    });

    return memberships.map((m) => m.userId);
  }

  async createSegment(data: {
    name: string;
    description?: string;
    segmentType: string;
    rules: any;
  }): Promise<any> {
    return this.prisma.userSegment.create({
      data: {
        name: data.name,
        description: data.description,
        segmentType: data.segmentType,
        rules: data.rules,
        active: true,
      },
    });
  }

  async updateSegment(
    segmentId: string,
    data: {
      name?: string;
      description?: string;
      rules?: any;
      active?: boolean;
    }
  ): Promise<any> {
    return this.prisma.userSegment.update({
      where: { id: segmentId },
      data,
    });
  }

  async deleteSegment(segmentId: string): Promise<void> {
    await this.prisma.userSegmentMembership.deleteMany({
      where: { segmentId },
    });
    await this.prisma.userSegment.delete({
      where: { id: segmentId },
    });
  }

  async getSegmentStatistics(segmentId: string): Promise<{
    memberCount: number;
    avgScore: number;
    growth: number;
  }> {
    const memberships = await this.prisma.userSegmentMembership.findMany({
      where: { segmentId },
    });

    const memberCount = memberships.length;
    const avgScore =
      memberCount > 0
        ? memberships.reduce((sum, m) => sum + (m.score || 0), 0) / memberCount
        : 0;

    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);

    const newMembers = memberships.filter(
      (m) => m.memberSince >= lastWeek
    ).length;
    const growth = memberCount > 0 ? (newMembers / memberCount) * 100 : 0;

    return {
      memberCount,
      avgScore,
      growth,
    };
  }

  async cleanupExpiredMemberships(): Promise<number> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await this.prisma.userSegmentMembership.deleteMany({
      where: {
        lastEvaluated: {
          lt: thirtyDaysAgo,
        },
      },
    });

    return result.count;
  }
}
