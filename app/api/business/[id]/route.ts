/**
 * Business Profile API
 * 
 * Example API endpoint with caching implementation
 */

import { NextRequest, NextResponse } from 'next/server'
import { withCache } from '@/lib/caching/api-cache'

/**
 * GET /api/business/[id]
 * Fetch business profile with caching
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const businessId = params.id

  // Use withCache helper for automatic caching
  const { data, cached } = await withCache(
    'business',
    async () => {
      // Simulate database fetch
      return await fetchBusinessFromDatabase(businessId)
    },
    {
      ttl: 30 * 60 * 1000, // 30 minutes
      tags: ['business', `business:${businessId}`],
      skipCache: false,
    }
  )({ id: businessId })

  // Add cache status to response headers
  const response = NextResponse.json(data, {
    status: 200,
    headers: {
      'X-Cache-Status': cached ? 'HIT' : 'MISS',
    },
  })

  return response
}

/**
 * PATCH /api/business/[id]
 * Update business profile and invalidate cache
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const businessId = params.id
  const body = await request.json()

  // Update business in database
  const updatedBusiness = await updateBusinessInDatabase(businessId, body)

  // Invalidate cache
  const { cacheInvalidation } = await import('@/lib/caching/api-cache')
  cacheInvalidation.invalidateBusiness(businessId)

  const response = NextResponse.json(updatedBusiness, {
    status: 200,
    headers: {
      'X-Cache-Invalidated': 'true',
    },
  })

  return response
}

/**
 * Simulated database fetch
 */
async function fetchBusinessFromDatabase(id: string) {
  // Simulate database query delay
  await new Promise(resolve => setTimeout(resolve, 50))

  // In production, this would be an actual database query
  return {
    id,
    name: `Business ${id}`,
    description: 'A great automotive parts business',
    rating: 4.5,
    reviews: 123,
    category: 'Auto Parts',
    location: 'Los Angeles, CA',
    phone: '+1 (555) 123-4567',
    website: 'https://example.com',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

/**
 * Simulated database update
 */
async function updateBusinessInDatabase(id: string, data: Record<string, unknown>) {
  // Simulate database update delay
  await new Promise(resolve => setTimeout(resolve, 100))

  // In production, this would be an actual database update
  return {
    id,
    ...data,
    updatedAt: new Date().toISOString(),
  }
}
