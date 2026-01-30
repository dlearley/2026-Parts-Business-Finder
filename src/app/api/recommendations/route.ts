import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  getSimilarParts,
  getHybridRecommendations,
  PartWithRelations as RecommendationPart,
} from '@/lib/recommendations';
import type { RecommendationSection, PartWithRelations } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const partId = searchParams.get('partId');
    const userId = searchParams.get('userId');
    const type = searchParams.get('type') || 'all';

    const sections: RecommendationSection[] = [];

    // Get all parts for recommendations
    const allPartsRaw = await prisma.part.findMany({
      where: { status: 'active' },
      include: {
        category: true,
        manufacturer: true,
        vendorOffers: {
          where: { isActive: true },
          include: { vendor: true },
          orderBy: { price: 'asc' },
          take: 3,
        },
        _count: {
          select: {
            favorites: true,
            reviews: true,
          },
        },
      },
      take: 500,
    });

    // Convert to recommendation-compatible format
    const allParts: RecommendationPart[] = allPartsRaw.map((p) => ({
      ...p,
      category: p.category ? { id: p.category.id, name: p.category.name } : undefined,
      manufacturer: p.manufacturer
        ? { id: p.manufacturer.id, name: p.manufacturer.name }
        : null,
      vendorOffers: p.vendorOffers.map((o) => ({
        price: o.price,
        stockStatus: o.stockStatus,
        vendor: {
          id: o.vendor.id,
          name: o.vendor.name,
          averageRating: o.vendor.averageRating,
        },
      })),
    }));

    // Similar parts (if viewing a specific part)
    if (partId && (type === 'all' || type === 'similar')) {
      const targetPart = allParts.find((p) => p.id === partId);
      if (targetPart) {
        const similar = getSimilarParts(targetPart, allParts, 8);

        const similarParts = similar
          .map((rec) => allPartsRaw.find((p) => p.id === rec.partId))
          .filter((p): p is NonNullable<typeof p> => p !== undefined);

        if (similarParts.length > 0) {
          sections.push({
            type: 'similar',
            title: 'Similar Parts',
            description: 'Parts with similar specifications',
            parts: similarParts as unknown as PartWithRelations[],
          });
        }
      }
    }

    // Popular parts
    if (type === 'all' || type === 'popular') {
      // Get view counts from browse history
      const viewCounts = await prisma.browseHistory.groupBy({
        by: ['partId'],
        _sum: {
          viewCount: true,
        },
        orderBy: {
          _sum: {
            viewCount: 'desc',
          },
        },
        take: 10,
      });

      const popularPartIds = viewCounts.map((v) => v.partId);
      const popularParts = popularPartIds
        .map((id) => allPartsRaw.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => p !== undefined);

      if (popularParts.length > 0) {
        sections.push({
          type: 'popular',
          title: 'Popular This Month',
          description: 'Most viewed parts',
          parts: popularParts as unknown as PartWithRelations[],
        });
      }
    }

    // New arrivals
    if (type === 'all' || type === 'new') {
      const newParts = await prisma.part.findMany({
        where: { status: 'active' },
        include: {
          category: true,
          manufacturer: true,
          vendorOffers: {
            where: { isActive: true },
            include: { vendor: true },
            orderBy: { price: 'asc' },
            take: 3,
          },
          _count: {
            select: {
              favorites: true,
              reviews: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
      });

      if (newParts.length > 0) {
        sections.push({
          type: 'new',
          title: 'New Arrivals',
          description: 'Recently added parts',
          parts: newParts as unknown as PartWithRelations[],
        });
      }
    }

    // Personalized recommendations (if user is logged in)
    if (userId && (type === 'all' || type === 'personalized')) {
      const userHistory = await prisma.browseHistory.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      });

      const userFavorites = await prisma.favorite.findMany({
        where: { userId },
      });

      if (userHistory.length > 0 || userFavorites.length > 0) {
        // Get recently viewed parts
        const recentPartIds = userHistory.slice(0, 5).map((h) => h.partId);
        const recentParts = recentPartIds
          .map((id) => allPartsRaw.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => p !== undefined);

        if (recentParts.length > 0) {
          sections.push({
            type: 'recently_viewed',
            title: 'Recently Viewed',
            description: 'Continue where you left off',
            parts: recentParts as unknown as PartWithRelations[],
          });
        }

        // Get recommendations based on history
        const viewCountsMap = new Map<string, number>();
        for (const h of userHistory) {
          viewCountsMap.set(h.partId, h.viewCount);
        }

        const hybridRecs = getHybridRecommendations(
          null,
          userHistory,
          userFavorites,
          allParts,
          { viewCounts: viewCountsMap, limit: 8 }
        );

        const recommendedParts = hybridRecs
          .map((rec) => allPartsRaw.find((p) => p.id === rec.partId))
          .filter((p): p is NonNullable<typeof p> => p !== undefined);

        if (recommendedParts.length > 0) {
          sections.push({
            type: 'personalized',
            title: 'Recommended for You',
            description: 'Based on your browsing history',
            parts: recommendedParts as unknown as PartWithRelations[],
          });
        }
      }
    }

    return NextResponse.json({ sections });
  } catch (error) {
    console.error('Recommendations error:', error);
    return NextResponse.json({ sections: [] });
  }
}
