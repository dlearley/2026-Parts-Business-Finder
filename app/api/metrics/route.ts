/**
 * API endpoint for collecting performance metrics
 */

import { NextRequest, NextResponse } from 'next/server'

/**
 * POST /api/metrics
 * Receives and stores performance metrics from the client
 */
export async function POST(request: NextRequest) {
  try {
    const metrics = await request.json()

    // Validate required fields
    if (!metrics.name || !metrics.value) {
      return NextResponse.json(
        { error: 'Missing required fields: name, value' },
        { status: 400 }
      )
    }

    // Log metrics (in production, send to analytics service)
    console.log('[Metrics]', JSON.stringify(metrics))

    // Store metrics for later analysis (could be stored in a database)
    // For now, just log them

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Failed to process metrics:', error)
    return NextResponse.json(
      { error: 'Failed to process metrics' },
      { status: 500 }
    )
  }
}
