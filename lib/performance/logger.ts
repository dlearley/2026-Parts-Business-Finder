/**
 * Performance Logger
 * 
 * Logs slow API requests, page loads, and performance issues
 */

/**
 * Log levels
 */
export enum LogLevel {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/**
 * Performance log entry
 */
export interface PerformanceLog {
  level: LogLevel
  message: string
  timestamp: Date
  duration?: number
  metadata?: Record<string, unknown>
}

/**
 * Performance thresholds
 */
export const thresholds = {
  API_SLOW: 1000, // 1 second
  API_CRITICAL: 2000, // 2 seconds
  PAGE_LOAD_SLOW: 3000, // 3 seconds
  PAGE_LOAD_CRITICAL: 5000, // 5 seconds
  LCP_GOOD: 2500,
  LCP_NEEDS_IMPROVEMENT: 4000,
  FID_GOOD: 100,
  FID_NEEDS_IMPROVEMENT: 300,
  CLS_GOOD: 0.1,
  CLS_NEEDS_IMPROVEMENT: 0.25,
}

/**
 * Performance logger class
 */
export class PerformanceLogger {
  private logs: PerformanceLog[] = []
  private maxLogs: number = 1000

  /**
   * Log slow API request
   */
  logSlowAPI(
    endpoint: string,
    duration: number,
    method: string = 'GET',
    metadata?: Record<string, unknown>
  ): void {
    const level = duration > thresholds.API_CRITICAL ? LogLevel.ERROR : LogLevel.WARN
    
    this.log({
      level,
      message: `Slow API request: ${method} ${endpoint}`,
      timestamp: new Date(),
      duration,
      metadata: {
        endpoint,
        method,
        ...metadata,
      },
    })

    // In production, send to monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoring({
        type: 'slow_api',
        endpoint,
        duration,
        method,
        level,
        metadata,
      })
    }
  }

  /**
   * Log slow page load
   */
  logSlowPageLoad(
    url: string,
    loadTime: number,
    metadata?: Record<string, unknown>
  ): void {
    const level = loadTime > thresholds.PAGE_LOAD_CRITICAL ? LogLevel.ERROR : LogLevel.WARN
    
    this.log({
      level,
      message: `Slow page load: ${url}`,
      timestamp: new Date(),
      duration: loadTime,
      metadata: {
        url,
        ...metadata,
      },
    })

    // In production, send to monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoring({
        type: 'slow_page',
        url,
        loadTime,
        level,
        metadata,
      })
    }
  }

  /**
   * Log Core Web Vitals degradation
   */
  logWebVitalsDegradation(
    metric: string,
    value: number,
    threshold: number,
    rating: string
  ): void {
    const level = rating === 'poor' ? LogLevel.ERROR : LogLevel.WARN
    
    this.log({
      level,
      message: `Core Web Vital degraded: ${metric}`,
      timestamp: new Date(),
      metadata: {
        metric,
        value,
        threshold,
        rating,
      },
    })

    // In production, send to monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoring({
        type: 'web_vitals',
        metric,
        value,
        threshold,
        rating,
        level,
      })
    }
  }

  /**
   * Log error
   */
  logError(message: string, error?: Error, metadata?: Record<string, unknown>): void {
    this.log({
      level: LogLevel.ERROR,
      message,
      timestamp: new Date(),
      metadata: {
        error: error?.message,
        stack: error?.stack,
        ...metadata,
      },
    })
  }

  /**
   * Log info
   */
  logInfo(message: string, metadata?: Record<string, unknown>): void {
    this.log({
      level: LogLevel.INFO,
      message,
      timestamp: new Date(),
      metadata,
    })
  }

  /**
   * Internal log method
   */
  private log(entry: PerformanceLog): void {
    this.logs.push(entry)
    
    // Keep only last N logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs)
    }

    // Console logging for development
    if (process.env.NODE_ENV === 'development') {
      const logMessage = `[${entry.level}] ${entry.message}`
      const metadata = entry.metadata ? JSON.stringify(entry.metadata, null, 2) : ''
      const duration = entry.duration ? ` (${entry.duration}ms)` : ''
      
      switch (entry.level) {
        case LogLevel.ERROR:
          console.error(logMessage, duration, metadata)
          break
        case LogLevel.WARN:
          console.warn(logMessage, duration, metadata)
          break
        case LogLevel.INFO:
          console.log(logMessage, duration, metadata)
          break
      }
    }
  }

  /**
   * Get all logs
   */
  getLogs(): PerformanceLog[] {
    return [...this.logs]
  }

  /**
   * Get logs by level
   */
  getLogsByLevel(level: LogLevel): PerformanceLog[] {
    return this.logs.filter(log => log.level === level)
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.logs = []
  }

  /**
   * Send to monitoring service (placeholder)
   */
  private sendToMonitoring(data: Record<string, unknown>): void {
    // In production, send to Sentry, DataDog, or similar service
    // For example:
    // Sentry.captureMessage(`Performance: ${data.type}`, { level: data.level, extra: data })
  }
}

// Global logger instance
export const perfLogger = new PerformanceLogger()

/**
 * Convenience function to log slow API
 */
export function logSlowAPI(
  endpoint: string,
  duration: number,
  method?: string,
  metadata?: Record<string, unknown>
): void {
  perfLogger.logSlowAPI(endpoint, duration, method, metadata)
}

/**
 * Convenience function to log slow page load
 */
export function logSlowPageLoad(
  url: string,
  loadTime: number,
  metadata?: Record<string, unknown>
): void {
  perfLogger.logSlowPageLoad(url, loadTime, metadata)
}

/**
 * Convenience function to log Web Vitals
 */
export function logWebVitalsDegradation(
  metric: string,
  value: number,
  threshold: number,
  rating: string
): void {
  perfLogger.logWebVitalsDegradation(metric, value, threshold, rating)
}
