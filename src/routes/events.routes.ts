import { Router, Request, Response, NextFunction } from 'express';
import { eventTrackingService } from '../services/event-tracking.service';
import { TrackEventRequest } from '../types/analytics.types';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * Track a single event
 */
router.post('/track', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const eventData: TrackEventRequest = req.body;

    // Add IP address and user agent from request
    if (!eventData.context) {
      eventData.context = {};
    }
    eventData.context.ip_address = req.ip;
    eventData.context.user_agent = req.get('user-agent');

    const eventId = await eventTrackingService.trackEvent(eventData);

    res.status(201).json({
      success: true,
      data: { event_id: eventId },
      message: 'Event tracked successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Track multiple events in batch
 */
router.post('/track/batch', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const events: TrackEventRequest[] = req.body.events;

    // Add context from request
    const enrichedEvents = events.map(event => ({
      ...event,
      context: {
        ...event.context,
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    }));

    const eventIds = await eventTrackingService.trackEvents(enrichedEvents);

    res.status(201).json({
      success: true,
      data: { event_ids: eventIds, count: eventIds.length },
      message: 'Events tracked successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Start a user session
 */
router.post('/sessions/start', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { user_id, landing_page } = req.body;

    const sessionId = await eventTrackingService.startSession(
      user_id,
      req.ip,
      req.get('user-agent'),
      req.get('referrer'),
      landing_page
    );

    res.status(201).json({
      success: true,
      data: { session_id: sessionId },
      message: 'Session started successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * End a user session
 */
router.post('/sessions/:sessionId/end', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sessionId } = req.params;

    await eventTrackingService.endSession(sessionId);

    res.json({
      success: true,
      message: 'Session ended successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Record a page view
 */
router.post('/page-view', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { session_id, page } = req.body;

    await eventTrackingService.recordPageView(
      session_id,
      page,
      req.body.user_id,
      req.get('referrer')
    );

    res.json({
      success: true,
      message: 'Page view recorded successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get events by type
 */
router.get('/events/:eventType', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { eventType } = req.params;
    const { from, to, limit = 100, offset = 0 } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const events = await eventTrackingService.getEventsByType(
      eventType,
      startDate,
      endDate,
      parseInt(limit as string),
      parseInt(offset as string)
    );

    res.json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get user events
 */
router.get('/users/:userId/events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = req.params;
    const { from, to, limit = 100 } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const events = await eventTrackingService.getUserEvents(
      userId,
      startDate,
      endDate,
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get session events
 */
router.get('/sessions/:sessionId/events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sessionId } = req.params;

    const events = await eventTrackingService.getSessionEvents(sessionId);

    res.json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get event counts by type
 */
router.get('/events/counts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { from, to } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const counts = await eventTrackingService.getEventCounts(startDate, endDate);

    res.json({
      success: true,
      data: counts,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
