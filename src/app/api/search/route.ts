import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { SearchEngine, getSuggestionForTypo, expandQueryWithSynonyms } from '@/lib/search';
import type { SearchResults, SearchFacets, PartWithRelations } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const startTime = performance.now();

  try {
    const { searchParams } = new URL(request.url);

    // Parse query parameters
    const query = searchParams.get('q') || '';
    const categories = searchParams.get('categories')?.split(',').filter(Boolean) || [];
    const manufacturers = searchParams.get('manufacturers')?.split(',').filter(Boolean) || [];
    const priceMin = searchParams.get('priceMin') ? parseFloat(searchParams.get('priceMin')!) : undefined;
    const priceMax = searchParams.get('priceMax') ? parseFloat(searchParams.get('priceMax')!) : undefined;
    const stockStatus = searchParams.get('stockStatus')?.split(',').filter(Boolean) || [];
    const condition = searchParams.get('condition')?.split(',').filter(Boolean) || [];
    const certifications = searchParams.get('certifications')?.split(',').filter(Boolean) || [];
    const sortBy = searchParams.get('sortBy') || 'relevance';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') || '24', 10), 100);

    // Build Prisma where clause
    const where: Record<string, unknown> = {
      status: 'active',
    };

    // Text search (simple LIKE for SQLite)
    if (query) {
      where.OR = [
        { name: { contains: query } },
        { sku: { contains: query } },
        { description: { contains: query } },
      ];
    }

    // Category filter
    if (categories.length > 0) {
      where.categoryId = { in: categories };
    }

    // Manufacturer filter
    if (manufacturers.length > 0) {
      where.manufacturerId = { in: manufacturers };
    }

    // Condition filter
    if (condition.length > 0) {
      where.condition = { in: condition };
    }

    // Certification filter (JSON array search - simplified for SQLite)
    if (certifications.length > 0) {
      where.AND = certifications.map((cert) => ({
        certifications: { contains: cert },
      }));
    }

    // Build orderBy
    let orderBy: Record<string, 'asc' | 'desc'>[] = [];
    switch (sortBy) {
      case 'name_asc':
        orderBy = [{ name: 'asc' }];
        break;
      case 'name_desc':
        orderBy = [{ name: 'desc' }];
        break;
      case 'newest':
        orderBy = [{ createdAt: 'desc' }];
        break;
      default:
        orderBy = [{ name: 'asc' }];
    }

    // Get total count
    const totalCount = await prisma.part.count({ where });

    // Get parts with relations
    let parts = await prisma.part.findMany({
      where,
      include: {
        category: true,
        manufacturer: true,
        vendorOffers: {
          where: {
            isActive: true,
            ...(stockStatus.length > 0 ? { stockStatus: { in: stockStatus } } : {}),
          },
          include: {
            vendor: true,
          },
          orderBy: {
            price: 'asc',
          },
        },
        _count: {
          select: {
            favorites: true,
            reviews: true,
          },
        },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    // Filter by price range (after getting vendor offers)
    if (priceMin !== undefined || priceMax !== undefined) {
      parts = parts.filter((part) => {
        const prices = part.vendorOffers.map((o) => o.price);
        if (prices.length === 0) return false;
        const minPartPrice = Math.min(...prices);
        const maxPartPrice = Math.max(...prices);
        if (priceMin !== undefined && maxPartPrice < priceMin) return false;
        if (priceMax !== undefined && minPartPrice > priceMax) return false;
        return true;
      });
    }

    // Sort by price if needed
    if (sortBy === 'price_low' || sortBy === 'price_high') {
      parts.sort((a, b) => {
        const priceA = a.vendorOffers[0]?.price ?? Infinity;
        const priceB = b.vendorOffers[0]?.price ?? Infinity;
        return sortBy === 'price_low' ? priceA - priceB : priceB - priceA;
      });
    }

    // Generate facets
    const facets = await generateFacets(where, stockStatus);

    // Check for spelling suggestion
    let spellingSuggestion: string | undefined;
    if (query && totalCount === 0) {
      const allPartNames = await prisma.part.findMany({
        select: { name: true },
        take: 1000,
      });
      const dictionary = allPartNames.map((p) => p.name);
      spellingSuggestion = getSuggestionForTypo(query, dictionary) || undefined;
    }

    const latencyMs = Math.round(performance.now() - startTime);

    // Log analytics
    await prisma.searchAnalytics.create({
      data: {
        query,
        filters: JSON.stringify({
          categories,
          manufacturers,
          priceMin,
          priceMax,
          stockStatus,
          condition,
          certifications,
        }),
        resultCount: totalCount,
        latencyMs,
      },
    }).catch(() => {
      // Ignore analytics errors
    });

    // Update popular searches
    if (query) {
      await prisma.popularSearch.upsert({
        where: { query },
        update: {
          count: { increment: 1 },
          lastSearchedAt: new Date(),
        },
        create: {
          query,
          count: 1,
        },
      }).catch(() => {
        // Ignore errors
      });
    }

    const response: SearchResults = {
      parts: parts as unknown as PartWithRelations[],
      totalCount,
      facets,
      spellingSuggestion,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
      latencyMs,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json(
      { error: 'Search failed', message: (error as Error).message },
      { status: 500 }
    );
  }
}

async function generateFacets(
  baseWhere: Record<string, unknown>,
  selectedStockStatus: string[]
): Promise<SearchFacets> {
  // Get category counts
  const categoryCounts = await prisma.part.groupBy({
    by: ['categoryId'],
    where: baseWhere,
    _count: true,
  });

  const categories = await prisma.category.findMany({
    where: { id: { in: categoryCounts.map((c) => c.categoryId) } },
  });

  // Get manufacturer counts
  const manufacturerCounts = await prisma.part.groupBy({
    by: ['manufacturerId'],
    where: { ...baseWhere, manufacturerId: { not: null } },
    _count: true,
  });

  const manufacturers = await prisma.manufacturer.findMany({
    where: { id: { in: manufacturerCounts.map((m) => m.manufacturerId!).filter(Boolean) } },
  });

  // Get condition counts
  const conditionCounts = await prisma.part.groupBy({
    by: ['condition'],
    where: baseWhere,
    _count: true,
  });

  // Get stock status counts from vendor offers
  const stockStatusCounts = await prisma.vendorOffer.groupBy({
    by: ['stockStatus'],
    where: { isActive: true },
    _count: true,
  });

  return {
    categories: {
      items: categoryCounts.map((c) => {
        const category = categories.find((cat) => cat.id === c.categoryId);
        return {
          id: c.categoryId,
          name: category?.name || 'Unknown',
          count: c._count,
        };
      }),
      total: categoryCounts.length,
    },
    manufacturers: {
      items: manufacturerCounts.map((m) => {
        const manufacturer = manufacturers.find((man) => man.id === m.manufacturerId);
        return {
          id: m.manufacturerId || '',
          name: manufacturer?.name || 'Unknown',
          count: m._count,
        };
      }),
      total: manufacturerCounts.length,
    },
    priceRanges: [
      { min: 0, max: 50, count: 0 },
      { min: 50, max: 100, count: 0 },
      { min: 100, max: 500, count: 0 },
      { min: 500, max: 1000, count: 0 },
      { min: 1000, max: Infinity, count: 0 },
    ],
    stockStatuses: {
      items: stockStatusCounts.map((s) => ({
        id: s.stockStatus,
        name: formatStockStatus(s.stockStatus),
        count: s._count,
        selected: selectedStockStatus.includes(s.stockStatus),
      })),
      total: stockStatusCounts.length,
    },
    conditions: {
      items: conditionCounts.map((c) => ({
        id: c.condition,
        name: formatCondition(c.condition),
        count: c._count,
      })),
      total: conditionCounts.length,
    },
    certifications: {
      items: [], // Would need to parse JSON arrays to aggregate
      total: 0,
    },
  };
}

function formatStockStatus(status: string): string {
  const map: Record<string, string> = {
    in_stock: 'In Stock',
    out_of_stock: 'Out of Stock',
    pre_order: 'Pre-Order',
    discontinued: 'Discontinued',
    low_stock: 'Low Stock',
  };
  return map[status] || status;
}

function formatCondition(condition: string): string {
  const map: Record<string, string> = {
    new: 'New',
    refurbished: 'Refurbished',
    used: 'Used',
  };
  return map[condition] || condition;
}
