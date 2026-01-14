/**
 * API endpoint for cache invalidation
 */

import { NextRequest, NextResponse } from 'next/server'
import { apiCache } from '@/lib/caching/api-cache'

/**
 * POST /api/cache/invalidate
 * Invalidate cache by tags or type
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { tags, type, params } = body

    if (tags && Array.isArray(tags)) {
      // Invalidate by tags
      apiCache.invalidateByTags(tags)
      return NextResponse.json(
        { success: true, invalidatedTags: tags },
        { status: 200 }
      )
    }

    if (type && params) {
      // Invalidate by type and params
      apiCache.delete(type, params)
      return NextResponse.json(
        { success: true, invalidated: { type, params } },
        { status: 200 }
      )
    }

    return NextResponse.json(
      { error: 'Invalid request: provide either tags or (type + params)' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Failed to invalidate cache:', error)
    return NextResponse.json(
      { error: 'Failed to invalidate cache' },
      { status: 500 }
    )
  }
}
