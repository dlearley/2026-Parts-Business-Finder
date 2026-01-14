/**
 * Search API
 * 
 * Search businesses with caching
 */

import { NextRequest, NextResponse } from 'next/server'
import { withCache } from '@/lib/caching/api-cache'

/**
 * GET /api/search
 * Search businesses with caching
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') || ''
  const location = searchParams.get('location') || ''
  const category = searchParams.get('category') || ''
  const page = parseInt(searchParams.get('page') || '1', 10)

  // Build cache key
  const params = {
    query,
    location,
    category,
    page,
  }

  // Use withCache helper for automatic caching
  const { data, cached } = await withCache(
    'search',
    async () => {
      // Simulate database search
      return await searchBusinesses(params)
    },
    {
      ttl: 15 * 60 * 1000, // 15 minutes
      tags: [
        'search',
        `query:${query}`,
        location ? `location:${location}` : '',
        category ? `category:${category}` : '',
      ].filter(Boolean),
      skipCache: false,
    }
  )(params)

  // Add cache status to response headers
  const response = NextResponse.json(data, {
    status: 200,
    headers: {
      'X-Cache-Status': cached ? 'HIT' : 'MISS',
      'Cache-Control': 'public, max-age=900, s-maxage=900, stale-while-revalidate=300',
    },
  })

  return response
}

/**
 * Simulated database search
 */
async function searchBusinesses(params: {
  query: string
  location: string
  category: string
  page: number
}) {
  // Simulate database search delay
  await new Promise(resolve => setTimeout(resolve, 100))

  // In production, this would be an actual database query with proper indexing
  const results = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    name: `Business ${i + 1}`,
    description: `Results for "${params.query}"`,
    rating: (4 + Math.random()).toFixed(1),
    reviews: Math.floor(Math.random() * 500) + 10,
    category: params.category || 'Auto Parts',
    location: params.location || 'Los Angeles, CA',
    phone: '+1 (555) 123-4567',
    website: 'https://example.com',
  }))

  return {
    results,
    pagination: {
      page: params.page,
      perPage: 10,
      total: 100,
      totalPages: 10,
    },
    query: params.query,
    filters: {
      location: params.location,
      category: params.category,
    },
  }
}
