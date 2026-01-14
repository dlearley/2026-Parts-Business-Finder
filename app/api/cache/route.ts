/**
 * API endpoint for cache management
 */

import { NextRequest, NextResponse } from 'next/server'
import { apiCache } from '@/lib/caching/api-cache'

/**
 * GET /api/cache
 * Get cache statistics
 */
export async function GET(request: NextRequest) {
  try {
    const stats = apiCache.getStats()
    return NextResponse.json({ stats }, { status: 200 })
  } catch (error) {
    console.error('Failed to get cache stats:', error)
    return NextResponse.json(
      { error: 'Failed to get cache stats' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/cache
 * Clear all caches
 */
export async function DELETE(request: NextRequest) {
  try {
    apiCache.clear()
    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Failed to clear cache:', error)
    return NextResponse.json(
      { error: 'Failed to clear cache' },
      { status: 500 }
    )
  }
}
