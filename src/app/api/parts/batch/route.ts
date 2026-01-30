import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = searchParams.get('ids')?.split(',').filter(Boolean) || [];

    if (ids.length === 0) {
      return NextResponse.json({ parts: [] });
    }

    if (ids.length > 50) {
      return NextResponse.json(
        { error: 'Too many IDs requested. Maximum is 50.' },
        { status: 400 }
      );
    }

    const parts = await prisma.part.findMany({
      where: {
        id: { in: ids },
      },
      include: {
        category: true,
        manufacturer: true,
        vendorOffers: {
          where: { isActive: true },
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
    });

    // Sort to maintain the original order
    const sortedParts = ids
      .map((id) => parts.find((p) => p.id === id))
      .filter(Boolean);

    return NextResponse.json({ parts: sortedParts });
  } catch (error) {
    console.error('Batch fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch parts' },
      { status: 500 }
    );
  }
}
