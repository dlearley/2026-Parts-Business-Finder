import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';

    if (!query || query.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    // Get matching parts
    const parts = await prisma.part.findMany({
      where: {
        OR: [
          { name: { contains: query } },
          { sku: { contains: query } },
        ],
        status: 'active',
      },
      select: {
        name: true,
      },
      take: 10,
    });

    // Get popular searches
    const popularSearches = await prisma.popularSearch.findMany({
      where: {
        query: { contains: query },
      },
      orderBy: {
        count: 'desc',
      },
      take: 5,
    });

    // Combine and deduplicate
    const suggestions = new Set<string>();
    
    for (const search of popularSearches) {
      suggestions.add(search.query);
    }
    
    for (const part of parts) {
      suggestions.add(part.name);
    }

    return NextResponse.json({
      suggestions: Array.from(suggestions).slice(0, 10),
    });
  } catch (error) {
    console.error('Suggestions error:', error);
    return NextResponse.json({ suggestions: [] });
  }
}
