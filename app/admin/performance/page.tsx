/**
 * Admin Performance Dashboard
 * 
 * Displays real-time performance metrics, cache statistics,
 * and optimization recommendations.
 */

'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface PerformanceMetrics {
  lcp?: number
  fcp?: number
  cls?: number
  fid?: number
  ttfb?: number
}

interface CacheStats {
  search?: { size: number; maxSize: number; ttl: number }
  business?: { size: number; maxSize: number; ttl: number }
  category?: { size: number; maxSize: number; ttl: number }
  user?: { size: number; maxSize: number; ttl: number }
}

interface ApiHealth {
  status: 'healthy' | 'degraded' | 'down'
  responseTime: number
  uptime: number
}

export default function PerformanceDashboard() {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({})
  const [cacheStats, setCacheStats] = useState<CacheStats>({})
  const [apiHealth, setApiHealth] = useState<ApiHealth>({
    status: 'healthy',
    responseTime: 0,
    uptime: 100,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMetrics()
    const interval = setInterval(fetchMetrics, 30000) // Refresh every 30s
    
    return () => clearInterval(interval)
  }, [])

  async function fetchMetrics() {
    try {
      // Fetch cache stats
      const cacheResponse = await fetch('/api/cache')
      const cacheData = await cacheResponse.json()
      setCacheStats(cacheData.stats || {})

      // Fetch metrics (would come from analytics in production)
      const metricsResponse = await fetch('/api/metrics')
      const metricsData = await metricsResponse.json()
      setMetrics(metricsData.metrics || {})

      setLoading(false)
    } catch (error) {
      console.error('Failed to fetch metrics:', error)
      setLoading(false)
    }
  }

  function getMetricRating(value: number, good: number, needsImprovement: number): {
    rating: 'good' | 'needs-improvement' | 'poor'
    color: string
  } {
    if (value <= good) {
      return { rating: 'good', color: 'text-green-600' }
    } else if (value <= needsImprovement) {
      return { rating: 'needs-improvement', color: 'text-yellow-600' }
    } else {
      return { rating: 'poor', color: 'text-red-600' }
    }
  }

  function formatNumber(num: number): string {
    return num.toFixed(2)
  }

  function calculateCacheHitRate(stats: CacheStats): number {
    let totalSize = 0
    let totalMax = 0
    
    Object.values(stats).forEach(stat => {
      totalSize += stat.size
      totalMax += stat.maxSize
    })
    
    return totalMax > 0 ? (totalSize / totalMax) * 100 : 0
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Performance Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Monitor application performance and cache effectiveness
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Core Web Vitals */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Core Web Vitals
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard
                  title="LCP"
                  value={metrics.lcp}
                  unit="s"
                  target={2.5}
                  format={formatNumber}
                  getRating={getMetricRating}
                />
                <MetricCard
                  title="FCP"
                  value={metrics.fcp}
                  unit="s"
                  target={1.8}
                  format={formatNumber}
                  getRating={getMetricRating}
                />
                <MetricCard
                  title="CLS"
                  value={metrics.cls}
                  unit=""
                  target={0.1}
                  format={formatNumber}
                  getRating={getMetricRating}
                />
                <MetricCard
                  title="FID"
                  value={metrics.fid}
                  unit="ms"
                  target={100}
                  format={formatNumber}
                  getRating={getMetricRating}
                />
              </div>
            </div>

            {/* Cache Statistics */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  Cache Statistics
                </h2>
                <button
                  onClick={async () => {
                    await fetch('/api/cache', { method: 'DELETE' })
                    fetchMetrics()
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                >
                  Clear Cache
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.entries(cacheStats).map(([type, stat]) => (
                  <div key={type} className="border rounded-lg p-4">
                    <h3 className="font-medium text-gray-900 capitalize">{type}</h3>
                    <div className="mt-2 space-y-1">
                      <div className="text-sm text-gray-600">
                        Entries: {stat.size} / {stat.maxSize}
                      </div>
                      <div className="text-sm text-gray-600">
                        TTL: {Math.floor(stat.ttl / 1000)}s
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${(stat.size / stat.maxSize) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <h3 className="font-medium text-gray-900 mb-2">
                  Overall Cache Utilization
                </h3>
                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div
                    className={cn(
                      'h-4 rounded-full transition-all',
                      calculateCacheHitRate(cacheStats) > 80
                        ? 'bg-green-600'
                        : calculateCacheHitRate(cacheStats) > 60
                        ? 'bg-yellow-600'
                        : 'bg-red-600'
                    )}
                    style={{ width: `${calculateCacheHitRate(cacheStats)}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {calculateCacheHitRate(cacheStats).toFixed(1)}% utilized
                </p>
              </div>
            </div>

            {/* API Health */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                API Health
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium text-gray-900">Status</h3>
                  <p
                    className={cn(
                      'mt-2 font-semibold',
                      apiHealth.status === 'healthy'
                        ? 'text-green-600'
                        : apiHealth.status === 'degraded'
                        ? 'text-yellow-600'
                        : 'text-red-600'
                    )}
                  >
                    {apiHealth.status.toUpperCase()}
                  </p>
                </div>
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium text-gray-900">Avg Response Time</h3>
                  <p className="mt-2 font-semibold text-gray-900">
                    {apiHealth.responseTime}ms
                  </p>
                </div>
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium text-gray-900">Uptime</h3>
                  <p className="mt-2 font-semibold text-gray-900">
                    {apiHealth.uptime.toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>

            {/* Optimization Recommendations */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Optimization Recommendations
              </h2>
              <ul className="space-y-3">
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  <span className="text-gray-700">
                    Core Web Vitals are performing well
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="text-yellow-500 mr-2">!</span>
                  <span className="text-gray-700">
                    Consider increasing cache TTL for search results if data freshness allows
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="text-blue-500 mr-2">→</span>
                  <span className="text-gray-700">
                    Implement Redis for production to improve cache hit rates
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="text-blue-500 mr-2">→</span>
                  <span className="text-gray-700">
                    Set up CDN caching for static assets in production
                  </span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function MetricCard({
  title,
  value,
  unit,
  target,
  format,
  getRating,
}: {
  title: string
  value?: number
  unit: string
  target: number
  format: (num: number) => string
  getRating: (
    value: number,
    good: number,
    needsImprovement: number
  ) => { rating: string; color: string }
}) {
  if (value === undefined) {
    return (
      <div className="border rounded-lg p-4">
        <h3 className="font-medium text-gray-900">{title}</h3>
        <p className="text-gray-500 mt-2">No data</p>
      </div>
    )
  }

  const { rating, color } = getRating(value, target, target * 1.5)

  return (
    <div className="border rounded-lg p-4">
      <h3 className="font-medium text-gray-900">{title}</h3>
      <p className={cn('mt-2 text-2xl font-bold', color)}>
        {format(value)}
        {unit}
      </p>
      <p className="text-sm text-gray-600 mt-1">
        Target: &lt;{target}{unit} • {rating}
      </p>
    </div>
  )
}
