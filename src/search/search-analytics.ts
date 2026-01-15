import { config } from '../config';
import { logger } from '../utils/logger';

export interface SearchEvent {
  searchId: string;
  query: string;
  type: string;
  filters?: Record<string, any>;
  userId?: string;
  userRole?: string;
  resultCount: number;
  duration: number;
  cached: boolean;
  timestamp: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface ClickEvent {
  searchId: string;
  resultId: string;
  resultType: string;
  rank: number;
  userId?: string;
  timestamp: Date;
}

export interface ZeroResultEvent {
  searchId: string;
  query: string;
  type: string;
  filters?: Record<string, any>;
  userId?: string;
  timestamp: Date;
}

export interface TrendingSearch {
  query: string;
  count: number;
  category?: string;
  lastSeen: Date;
}

export interface SearchMetrics {
  totalSearches: number;
  uniqueQueries: number;
  averageResults: number;
  zeroResultRate: number;
  averageDuration: number;
  cacheHitRate: number;
  topQueries: Array<{ query: string; count: number }>;
  zeroResultQueries: Array<{ query: string; count: number }>;
}

export class SearchAnalytics {
  private static instance: SearchAnalytics;
  private events: SearchEvent[] = [];
  private clickEvents: ClickEvent[] = [];
  private zeroResultEvents: ZeroResultEvent[] = [];
  private eventBuffer: SearchEvent[] = [];
  private maxBufferSize = 1000;
  private flushInterval: NodeJS.Timeout | null = null;

  private constructor() {
    if (config.monitoring.enableSearchAnalytics) {
      this.startEventProcessing();
    }
  }

  public static getInstance(): SearchAnalytics {
    if (!SearchAnalytics.instance) {
      SearchAnalytics.instance = new SearchAnalytics();
    }
    return SearchAnalytics.instance;
  }

  private startEventProcessing(): void {
    this.flushInterval = setInterval(() => {
      this.flushEvents();
    }, 60000);
  }

  public async recordSearch(
    options: any,
    resultCount: number,
    duration: number,
    cached: boolean
  ): Promise<void> {
    if (!config.monitoring.enableSearchAnalytics) {
      return;
    }

    const event: SearchEvent = {
      searchId: this.generateSearchId(),
      query: options.query,
      type: options.type,
      filters: options.filters,
      userId: options.userId,
      userRole: options.userRole,
      resultCount,
      duration,
      cached,
      timestamp: new Date(),
    };

    this.eventBuffer.push(event);

    if (this.eventBuffer.length >= this.maxBufferSize) {
      await this.flushEvents();
    }
  }

  public async recordClick(
    searchId: string,
    resultId: string,
    resultType: string,
    rank: number,
    userId?: string
  ): Promise<void> {
    if (!config.monitoring.enableSearchAnalytics) {
      return;
    }

    const event: ClickEvent = {
      searchId,
      resultId,
      resultType,
      rank,
      userId,
      timestamp: new Date(),
    };

    this.clickEvents.push(event);

    if (this.clickEvents.length >= this.maxBufferSize) {
      this.clickEvents = this.clickEvents.slice(-500);
    }
  }

  public async recordSearchError(options: any, error: any): Promise<void> {
    logger.error('Search error recorded', {
      query: options.query,
      type: options.type,
      error: error.message,
    });
  }

  private recordZeroResult(
    searchId: string,
    query: string,
    type: string,
    filters?: Record<string, any>,
    userId?: string
  ): void {
    const event: ZeroResultEvent = {
      searchId,
      query,
      type,
      filters,
      userId,
      timestamp: new Date(),
    };

    this.zeroResultEvents.push(event);

    if (this.zeroResultEvents.length >= this.maxBufferSize) {
      this.zeroResultEvents = this.zeroResultEvents.slice(-500);
    }
  }

  private async flushEvents(): Promise<void> {
    if (this.eventBuffer.length === 0) {
      return;
    }

    const eventsToFlush = [...this.eventBuffer];
    this.eventBuffer = [];

    for (const event of eventsToFlush) {
      this.events.push(event);

      if (event.resultCount === 0) {
        this.recordZeroResult(
          event.searchId,
          event.query,
          event.type,
          event.filters,
          event.userId
        );
      }
    }

    if (this.events.length > 10000) {
      this.events = this.events.slice(-5000);
    }

    logger.debug('Analytics events flushed', { count: eventsToFlush.length });
  }

  public getMetrics(timeRange: 'hour' | 'day' | 'week' | 'all' = 'day'): SearchMetrics {
    const now = new Date();
    const cutoffDate = this.getCutoffDate(now, timeRange);

    const filteredEvents = this.events.filter(
      (event) => event.timestamp >= cutoffDate
    );

    if (filteredEvents.length === 0) {
      return this.getEmptyMetrics();
    }

    const totalSearches = filteredEvents.length;
    const uniqueQueries = new Set(filteredEvents.map((e) => e.query.toLowerCase().trim())).size;
    const averageResults = filteredEvents.reduce((sum, e) => sum + e.resultCount, 0) / totalSearches;
    const zeroResultCount = filteredEvents.filter((e) => e.resultCount === 0).length;
    const zeroResultRate = (zeroResultCount / totalSearches) * 100;
    const averageDuration = filteredEvents.reduce((sum, e) => sum + e.duration, 0) / totalSearches;
    const cachedCount = filteredEvents.filter((e) => e.cached).length;
    const cacheHitRate = (cachedCount / totalSearches) * 100;

    const queryCounts = new Map<string, number>();
    for (const event of filteredEvents) {
      const query = event.query.toLowerCase().trim();
      queryCounts.set(query, (queryCounts.get(query) || 0) + 1);
    }

    const topQueries = Array.from(queryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([query, count]) => ({ query, count }));

    const zeroResultQueryCounts = new Map<string, number>();
    for (const event of filteredEvents) {
      if (event.resultCount === 0) {
        const query = event.query.toLowerCase().trim();
        zeroResultQueryCounts.set(query, (zeroResultQueryCounts.get(query) || 0) + 1);
      }
    }

    const zeroResultQueries = Array.from(zeroResultQueryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([query, count]) => ({ query, count }));

    return {
      totalSearches,
      uniqueQueries,
      averageResults,
      zeroResultRate,
      averageDuration,
      cacheHitRate,
      topQueries,
      zeroResultQueries,
    };
  }

  public getTrendingSearches(timeRange: 'hour' | 'day' | 'week' = 'hour', limit: number = 10): TrendingSearch[] {
    const now = new Date();
    const cutoffDate = this.getCutoffDate(now, timeRange);

    const filteredEvents = this.events.filter(
      (event) => event.timestamp >= cutoffDate
    );

    const queryCounts = new Map<string, { count: number; lastSeen: Date; category?: string }>();

    for (const event of filteredEvents) {
      const query = event.query.toLowerCase().trim();
      const existing = queryCounts.get(query);

      if (existing) {
        existing.count++;
        if (event.timestamp > existing.lastSeen) {
          existing.lastSeen = event.timestamp;
        }
      } else {
        queryCounts.set(query, {
          count: 1,
          lastSeen: event.timestamp,
          category: (event.filters?.category as string) || undefined,
        });
      }
    }

    return Array.from(queryCounts.entries())
      .map(([query, data]) => ({
        query,
        count: data.count,
        category: data.category,
        lastSeen: data.lastSeen,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  public getSlowQueries(threshold: number = 1000, limit: number = 20): Array<{
    query: string;
    type: string;
    duration: number;
    timestamp: Date;
  }> {
    const slowQueries = this.events
      .filter((event) => event.duration >= threshold)
      .map((event) => ({
        query: event.query,
        type: event.type,
        duration: event.duration,
        timestamp: event.timestamp,
      }))
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit);

    return slowQueries;
  }

  public getClickThroughRate(timeRange: 'hour' | 'day' | 'week' = 'day'): number {
    const now = new Date();
    const cutoffDate = this.getCutoffDate(now, timeRange);

    const searches = this.events.filter((event) => event.timestamp >= cutoffDate);
    const clicks = this.clickEvents.filter((event) => event.timestamp >= cutoffDate);

    if (searches.length === 0) {
      return 0;
    }

    return (clicks.length / searches.length) * 100;
  }

  public getAverageResultRank(timeRange: 'hour' | 'day' | 'week' = 'day'): number {
    const now = new Date();
    const cutoffDate = this.getCutoffDate(now, timeRange);

    const clicks = this.clickEvents.filter((event) => event.timestamp >= cutoffDate);

    if (clicks.length === 0) {
      return 0;
    }

    const totalRank = clicks.reduce((sum, event) => sum + event.rank, 0);
    return totalRank / clicks.length;
  }

  public getZeroResultQueries(limit: number = 10): Array<{ query: string; count: number; type: string }> {
    const queryMap = new Map<string, { count: number; type: string }>();

    for (const event of this.zeroResultEvents) {
      const query = event.query.toLowerCase().trim();
      const existing = queryMap.get(query);

      if (existing) {
        existing.count++;
      } else {
        queryMap.set(query, { count: 1, type: event.type });
      }
    }

    return Array.from(queryMap.entries())
      .map(([query, data]) => ({ query, count: data.count, type: data.type }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  private getCutoffDate(now: Date, timeRange: string): Date {
    const cutoffDate = new Date(now);

    switch (timeRange) {
      case 'hour':
        cutoffDate.setHours(now.getHours() - 1);
        break;
      case 'day':
        cutoffDate.setDate(now.getDate() - 1);
        break;
      case 'week':
        cutoffDate.setDate(now.getDate() - 7);
        break;
      default:
        cutoffDate.setHours(now.getHours() - 1);
    }

    return cutoffDate;
  }

  private getEmptyMetrics(): SearchMetrics {
    return {
      totalSearches: 0,
      uniqueQueries: 0,
      averageResults: 0,
      zeroResultRate: 0,
      averageDuration: 0,
      cacheHitRate: 0,
      topQueries: [],
      zeroResultQueries: [],
    };
  }

  private generateSearchId(): string {
    return `search_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public async exportAnalyticsData(startTime: Date, endTime: Date): Promise<SearchEvent[]> {
    return this.events.filter(
      (event) => event.timestamp >= startTime && event.timestamp <= endTime
    );
  }

  public resetAnalytics(): void {
    this.events = [];
    this.clickEvents = [];
    this.zeroResultEvents = [];
    this.eventBuffer = [];
    logger.info('Analytics data reset');
  }

  public async close(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    await this.flushEvents();
    logger.info('Search analytics closed');
  }
}

export const searchAnalytics = SearchAnalytics.getInstance();
