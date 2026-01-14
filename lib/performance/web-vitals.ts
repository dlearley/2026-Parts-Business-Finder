/**
 * Web Vitals Monitoring and Reporting
 * 
 * Captures Core Web Vitals and custom metrics for performance monitoring.
 * Sends metrics to analytics service for analysis and alerting.
 */

import { onCLS, onFID, onFCP, onLCP, onTTFB, Metric } from 'web-vitals'

/**
 * Metric configuration and thresholds
 */
export const metricThresholds = {
  LCP: { good: 2500, needsImprovement: 4000 }, // Largest Contentful Paint
  FID: { good: 100, needsImprovement: 300 },   // First Input Delay
  CLS: { good: 0.1, needsImprovement: 0.25 },  // Cumulative Layout Shift
  FCP: { good: 1800, needsImprovement: 3000 }, // First Contentful Paint
  TTFB: { good: 800, needsImprovement: 1800 }, // Time to First Byte
}

/**
 * Custom metrics to track
 */
export interface CustomMetrics {
  pageLoadTime: number
  domContentLoadedTime: number
  firstRenderTime: number
  apiResponseTime: number
  cacheHitRate: number
}

/**
 * Get metric rating (good, needs-improvement, poor)
 */
export function getMetricRating(metric: Metric): string {
  const { name, value } = metric
  const threshold = metricThresholds[name as keyof typeof metricThresholds]
  
  if (!threshold) return 'unknown'
  
  if (value <= threshold.good) return 'good'
  if (value <= threshold.needsImprovement) return 'needs-improvement'
  return 'poor'
}

/**
 * Check if metric meets target
 */
export function isMetricGood(metric: Metric): boolean {
  return getMetricRating(metric) === 'good'
}

/**
 * Collect all Core Web Vitals
 */
export function collectWebVitals() {
  const metrics: Record<string, number> = {}

  onCLS((metric) => {
    metrics.CLS = metric.value
    reportMetric('CLS', metric)
  })

  onFID((metric) => {
    metrics.FID = metric.value
    reportMetric('FID', metric)
  })

  onFCP((metric) => {
    metrics.FCP = metric.value
    reportMetric('FCP', metric)
  })

  onLCP((metric) => {
    metrics.LCP = metric.value
    reportMetric('LCP', metric)
  })

  onTTFB((metric) => {
    metrics.TTFB = metric.value
    reportMetric('TTFB', metric)
  })

  return metrics
}

/**
 * Report metric to analytics endpoint
 */
export async function reportMetric(name: string, metric: Metric): Promise<void> {
  const rating = getMetricRating(metric)
  
  const payload = {
    name,
    value: metric.value,
    rating,
    id: metric.id,
    delta: metric.delta,
    navigationType: metric.navigationType,
    timestamp: Date.now(),
    url: window.location.href,
    userAgent: navigator.userAgent,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
    },
  }

  // Send to analytics endpoint
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/metrics', JSON.stringify(payload))
    } else {
      await fetch('/api/metrics', {
        method: 'POST',
        body: JSON.stringify(payload),
        keepalive: true,
      })
    }
  } catch (error) {
    console.error('Failed to report metric:', error)
  }
}

/**
 * Track custom metrics
 */
export function trackCustomMetric(name: keyof CustomMetrics, value: number): void {
  const payload = {
    name,
    value,
    timestamp: Date.now(),
    url: window.location.href,
  }

  try {
    navigator.sendBeacon('/api/metrics', JSON.stringify(payload))
  } catch (error) {
    console.error('Failed to track custom metric:', error)
  }
}

/**
 * Track page load time
 */
export function trackPageLoadTime(): void {
  const timing = performance.timing
  if (timing) {
    const pageLoadTime = timing.loadEventEnd - timing.navigationStart
    const domContentLoadedTime = timing.domContentLoadedEventEnd - timing.navigationStart
    
    trackCustomMetric('pageLoadTime', pageLoadTime)
    trackCustomMetric('domContentLoadedTime', domContentLoadedTime)
  }
}

/**
 * Track API response time
 */
export function trackApiResponseTime(endpoint: string, duration: number): void {
  const payload = {
    name: 'apiResponseTime',
    value: duration,
    endpoint,
    timestamp: Date.now(),
  }

  try {
    navigator.sendBeacon('/api/metrics', JSON.stringify(payload))
  } catch (error) {
    console.error('Failed to track API response time:', error)
  }
}

/**
 * Check if Core Web Vitals pass acceptance criteria
 */
export function checkPerformanceThresholds(metrics: Record<string, number>): {
  passed: boolean
  details: Record<string, { passed: boolean; value: number; threshold: number }>
} {
  const details: Record<string, { passed: boolean; value: number; threshold: number }> = {}
  
  for (const [name, value] of Object.entries(metrics)) {
    const threshold = metricThresholds[name as keyof typeof metricThresholds]
    if (threshold) {
      details[name] = {
        passed: value <= threshold.good,
        value,
        threshold: threshold.good,
      }
    }
  }

  const passed = Object.values(details).every(d => d.passed)
  
  return { passed, details }
}

/**
 * Performance observer for custom metrics
 */
export function observePerformanceEntries(): void {
  if (typeof window === 'undefined') return

  // Observe Long Tasks (blocking main thread > 50ms)
  const longTaskObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration > 100) {
        console.warn('Long Task detected:', entry)
        trackCustomMetric('pageLoadTime', entry.duration)
      }
    }
  })
  
  try {
    longTaskObserver.observe({ entryTypes: ['longtask'] })
  } catch (e) {
    // Long task observer not supported
  }
}

/**
 * Initialize web vitals tracking
 */
export function initWebVitalsTracking(): void {
  collectWebVitals()
  observePerformanceEntries()
  
  // Track page load time when page loads
  if (document.readyState === 'complete') {
    trackPageLoadTime()
  } else {
    window.addEventListener('load', trackPageLoadTime)
  }
}
