import { logger } from '@/lib/logger/logger.service';
import { addBreadcrumb } from '@/lib/monitoring/sentry';

export type DeviceInfo = {
  userAgent?: string;
  language?: string;
  platform?: string;
};

export type GeoLocation = {
  country?: string;
  region?: string;
  city?: string;
};

export type PageView = {
  path: string;
  startedAt: number;
  durationMs?: number;
};

export type UserEvent = {
  name: string;
  timestamp: number;
  properties?: Record<string, unknown>;
};

export interface UserSession {
  sessionId: string;
  userId?: string;
  startTime: number;
  endTime?: number;
  durationMs?: number;
  pageViews: PageView[];
  events: UserEvent[];
  deviceInfo: DeviceInfo;
  location?: GeoLocation;
  referrer?: string;
}

export class SessionTracker {
  private session: UserSession;
  private currentPage?: PageView;

  constructor(sessionId?: string) {
    this.session = {
      sessionId: sessionId ?? this.generateSessionId(),
      startTime: Date.now(),
      pageViews: [],
      events: [],
      deviceInfo: this.getDeviceInfo(),
      referrer: typeof document !== 'undefined' ? document.referrer : undefined
    };
  }

  getSession() {
    return this.session;
  }

  setUser(userId?: string) {
    this.session.userId = userId;
  }

  trackPageView(path: string) {
    const now = Date.now();

    if (this.currentPage) {
      this.currentPage.durationMs = now - this.currentPage.startedAt;
    }

    const pv: PageView = { path, startedAt: now };
    this.session.pageViews.push(pv);
    this.currentPage = pv;

    addBreadcrumb({
      category: 'navigation',
      message: `Page view: ${path}`,
      level: 'info'
    });

    logger.info('Session page view', { sessionId: this.session.sessionId, path });
  }

  trackEvent(eventName: string, properties?: Record<string, unknown>) {
    const evt: UserEvent = { name: eventName, timestamp: Date.now(), properties };
    this.session.events.push(evt);

    addBreadcrumb({
      category: 'event',
      message: eventName,
      data: properties,
      level: 'info'
    });

    logger.info('Session event', { sessionId: this.session.sessionId, eventName, properties });
  }

  trackError(error: unknown, context?: Record<string, unknown>) {
    logger.captureException(error, { sessionId: this.session.sessionId, ...context });
  }

  end() {
    this.session.endTime = Date.now();
    this.session.durationMs = this.session.endTime - this.session.startTime;

    if (this.currentPage && !this.currentPage.durationMs) {
      this.currentPage.durationMs = this.session.endTime - this.currentPage.startedAt;
    }

    logger.info('Session ended', {
      sessionId: this.session.sessionId,
      durationMs: this.session.durationMs,
      pageViews: this.session.pageViews.length,
      events: this.session.events.length
    });
  }

  private getDeviceInfo(): DeviceInfo {
    if (typeof navigator === 'undefined') return {};

    return {
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: (navigator as any).userAgentData?.platform ?? navigator.platform
    };
  }

  private generateSessionId() {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
    return `sess-${Math.random().toString(16).slice(2)}-${Date.now()}`;
  }
}
