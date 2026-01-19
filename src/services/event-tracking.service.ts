import { v4 as uuidv4 } from 'uuid';
import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  AnalyticsEvent,
  TrackEventRequest,
  UserSession,
  EventType,
} from '../types/analytics.types';

export class EventTrackingService {
  private readonly eventQueue: Map<string, AnalyticsEvent[]> = new Map();
  private readonly batchSize: number = 100;
  private readonly flushInterval: number = 5000; // 5 seconds

  constructor() {
    this.startBatchProcessor();
  }

  /**
   * Track a single analytics event
   */
  async trackEvent(eventData: TrackEventRequest): Promise<string> {
    const event: AnalyticsEvent = {
      event_id: uuidv4(),
      event_type: eventData.event_type,
      user_id: eventData.user_id,
      session_id: eventData.session_id,
      properties: eventData.properties || {},
      context: eventData.context || {},
      timestamp: eventData.timestamp || new Date(),
      processed: false,
    };

    // Add to batch queue
    this.addToBatch(event);

    // Also store in Redis for real-time analytics
    await this.cacheEvent(event);

    return event.event_id;
  }

  /**
   * Track multiple events in batch
   */
  async trackEvents(events: TrackEventRequest[]): Promise<string[]> {
    const eventIds: string[] = [];

    for (const eventData of events) {
      const eventId = await this.trackEvent(eventData);
      eventIds.push(eventId);
    }

    return eventIds;
  }

  /**
   * Start a user session
   */
  async startSession(
    userId?: string,
    ipAddress?: string,
    userAgent?: string,
    referrer?: string,
    landingPage?: string
  ): Promise<string> {
    const sessionId = uuidv4();
    const deviceInfo = this.parseUserAgent(userAgent);

    const session: UserSession = {
      session_id: sessionId,
      user_id: userId,
      ip_address: ipAddress,
      user_agent: userAgent,
      referrer: referrer,
      landing_page: landingPage,
      page_views: 0,
      start_time: new Date(),
      device_type: deviceInfo.deviceType,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      properties: {},
    };

    await db.query(
      `INSERT INTO user_sessions (
        session_id, user_id, ip_address, user_agent, referrer, landing_page,
        page_views, start_time, device_type, browser, os, properties
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        session.session_id,
        session.user_id,
        session.ip_address,
        session.user_agent,
        session.referrer,
        session.landing_page,
        session.page_views,
        session.start_time,
        session.device_type,
        session.browser,
        session.os,
        JSON.stringify(session.properties),
      ]
    );

    // Track session start event
    await this.trackEvent({
      event_type: 'session_start',
      user_id: userId,
      session_id: sessionId,
      properties: {
        landing_page: landingPage,
        referrer: referrer,
        device_type: deviceInfo.deviceType,
      },
    });

    return sessionId;
  }

  /**
   * End a user session
   */
  async endSession(sessionId: string): Promise<void> {
    const session = await db.query<UserSession>(
      'SELECT * FROM user_sessions WHERE session_id = $1 AND end_time IS NULL',
      [sessionId]
    );

    if (session.rows.length === 0) {
      Logger.warn('Session not found or already ended', { sessionId });
      return;
    }

    const sessionData = session.rows[0];
    const duration = Math.floor(
      (new Date().getTime() - sessionData.start_time.getTime()) / 1000
    );

    await db.query(
      `UPDATE user_sessions 
       SET end_time = NOW(), duration_seconds = $1 
       WHERE session_id = $2`,
      [duration, sessionId]
    );

    // Track session end event
    await this.trackEvent({
      event_type: 'session_end',
      session_id: sessionId,
      user_id: sessionData.user_id,
      properties: {
        duration_seconds: duration,
        page_views: sessionData.page_views,
      },
    });

    // Invalidate session cache
    await redis.del(`session:${sessionId}`);
  }

  /**
   * Record page view
   */
  async recordPageView(
    sessionId: string,
    page: string,
    userId?: string,
    referrer?: string
  ): Promise<void> {
    // Update session page views
    await db.query(
      `UPDATE user_sessions 
       SET page_views = page_views + 1, exit_page = $1 
       WHERE session_id = $2`,
      [page, sessionId]
    );

    // Track page view event
    await this.trackEvent({
      event_type: 'page_view',
      user_id: userId,
      session_id: sessionId,
      properties: {
        page,
        referrer,
      },
    });
  }

  /**
   * Get events by type and time range
   */
  async getEventsByType(
    eventType: string,
    startDate: Date,
    endDate: Date,
    limit: number = 100,
    offset: number = 0
  ): Promise<AnalyticsEvent[]> {
    const result = await db.query<AnalyticsEvent>(
      `SELECT * FROM analytics_events 
       WHERE event_type = $1 
         AND timestamp >= $2 
         AND timestamp <= $3 
       ORDER BY timestamp DESC 
       LIMIT $4 OFFSET $5`,
      [eventType, startDate, endDate, limit, offset]
    );

    return result.rows;
  }

  /**
   * Get user events
   */
  async getUserEvents(
    userId: string,
    startDate: Date,
    endDate: Date,
    limit: number = 100
  ): Promise<AnalyticsEvent[]> {
    const result = await db.query<AnalyticsEvent>(
      `SELECT * FROM analytics_events 
       WHERE user_id = $1 
         AND timestamp >= $2 
         AND timestamp <= $3 
       ORDER BY timestamp DESC 
       LIMIT $4`,
      [userId, startDate, endDate, limit]
    );

    return result.rows;
  }

  /**
   * Get session events
   */
  async getSessionEvents(sessionId: string): Promise<AnalyticsEvent[]> {
    const result = await db.query<AnalyticsEvent>(
      `SELECT * FROM analytics_events 
       WHERE session_id = $1 
       ORDER BY timestamp ASC`,
      [sessionId]
    );

    return result.rows;
  }

  /**
   * Get event counts by type for a time range
   */
  async getEventCounts(
    startDate: Date,
    endDate: Date
  ): Promise<Record<string, number>> {
    const result = await db.query<{ event_type: string; count: number }>(
      `SELECT event_type, COUNT(*) as count 
       FROM analytics_events 
       WHERE timestamp >= $1 AND timestamp <= $2 
       GROUP BY event_type 
       ORDER BY count DESC`,
      [startDate, endDate]
    );

    return result.rows.reduce((acc, row) => {
      acc[row.event_type] = row.count;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Add event to batch queue
   */
  private addToBatch(event: AnalyticsEvent): void {
    const key = 'default';
    if (!this.eventQueue.has(key)) {
      this.eventQueue.set(key, []);
    }
    this.eventQueue.get(key)!.push(event);

    // Flush if batch size reached
    if (this.eventQueue.get(key)!.length >= this.batchSize) {
      this.flushBatch(key);
    }
  }

  /**
   * Start batch processor
   */
  private startBatchProcessor(): void {
    setInterval(() => {
      for (const key of this.eventQueue.keys()) {
        this.flushBatch(key);
      }
    }, this.flushInterval);
  }

  /**
   * Flush batch to database
   */
  private async flushBatch(key: string): Promise<void> {
    const events = this.eventQueue.get(key);
    if (!events || events.length === 0) return;

    try {
      const values = events.map((event) => [
        event.event_id,
        event.event_type,
        event.user_id,
        event.session_id,
        JSON.stringify(event.properties),
        JSON.stringify(event.context),
        event.timestamp,
      ]);

      await db.query(
        `INSERT INTO analytics_events (
          event_id, event_type, user_id, session_id, 
          properties, context, timestamp
        ) SELECT * FROM unnest($1::uuid[], $2::text[], $3::uuid[], $4::uuid[], 
          $5::jsonb[], $6::jsonb[], $7::timestamp[])`,
        [
          values.map((v) => v[0]),
          values.map((v) => v[1]),
          values.map((v) => v[2]),
          values.map((v) => v[3]),
          values.map((v) => v[4]),
          values.map((v) => v[5]),
          values.map((v) => v[6]),
        ]
      );

      events.length = 0;
      Logger.debug('Event batch flushed successfully', { count: values.length });
    } catch (error) {
      Logger.error('Failed to flush event batch', { error });
    }
  }

  /**
   * Cache event in Redis for real-time queries
   */
  private async cacheEvent(event: AnalyticsEvent): Promise<void> {
    const cacheKey = `event:${event.event_type}:${event.timestamp.getTime()}`;
    const ttl = parseInt(process.env.METRICS_CACHE_TTL || '60');
    await redis.setJSON(cacheKey, event, ttl);

    // Increment event type counter
    const counterKey = `event_count:${event.event_type}:${new Date().toISOString().split('T')[0]}`;
    await redis.increment(counterKey);
    await redis.expire(counterKey, 86400 * 7); // 7 days
  }

  /**
   * Parse user agent string
   */
  private parseUserAgent(userAgent?: string): {
    deviceType: string;
    browser: string;
    os: string;
  } {
    if (!userAgent) {
      return { deviceType: 'unknown', browser: 'unknown', os: 'unknown' };
    }

    let deviceType = 'desktop';
    let browser = 'unknown';
    let os = 'unknown';

    // Detect device type
    if (/mobile/i.test(userAgent)) {
      deviceType = 'mobile';
    } else if (/tablet|ipad/i.test(userAgent)) {
      deviceType = 'tablet';
    }

    // Detect browser
    if (/chrome/i.test(userAgent) && !/edge|opr/i.test(userAgent)) {
      browser = 'chrome';
    } else if (/safari/i.test(userAgent) && !/chrome/i.test(userAgent)) {
      browser = 'safari';
    } else if (/firefox/i.test(userAgent)) {
      browser = 'firefox';
    } else if (/edge/i.test(userAgent)) {
      browser = 'edge';
    }

    // Detect OS
    if (/windows/i.test(userAgent)) {
      os = 'windows';
    } else if (/macintosh|mac os x/i.test(userAgent)) {
      os = 'macos';
    } else if (/linux/i.test(userAgent)) {
      os = 'linux';
    } else if (/android/i.test(userAgent)) {
      os = 'android';
    } else if (/iphone|ipad/i.test(userAgent)) {
      os = 'ios';
    }

    return { deviceType, browser, os };
  }
}

export const eventTrackingService = new EventTrackingService();
