import { Router } from 'express';
import { asyncHandler } from '@/middleware';
import { logger } from '@/observability/logging/logger';
import { recordLeadCreated } from '@/observability/metrics/collector';
import { startSpanFromRequest } from '@/observability/tracing/tracer';

// Import controllers
import leadController from '@/controllers/leadController';
import dealController from '@/controllers/dealController';
import activityController from '@/controllers/activityController';
import userController from '@/controllers/userController';
import organizationController from '@/controllers/organizationController';

const router = Router();

// Leads routes
router.get('/leads', asyncHandler(leadController.getLeads));
router.get('/leads/:id', asyncHandler(leadController.getLead));
router.post('/leads', asyncHandler(leadController.createLead));
router.put('/leads/:id', asyncHandler(leadController.updateLead));
router.delete('/leads/:id', asyncHandler(leadController.deleteLead));

// Deals routes
router.get('/deals', asyncHandler(dealController.getDeals));
router.get('/deals/:id', asyncHandler(dealController.getDeal));
router.post('/deals', asyncHandler(dealController.createDeal));
router.put('/deals/:id', asyncHandler(dealController.updateDeal));
router.delete('/deals/:id', asyncHandler(dealController.deleteDeal));

// Activities routes
router.get('/activities', asyncHandler(activityController.getActivities));
router.get('/activities/:id', asyncHandler(activityController.getActivity));
router.post('/activities', asyncHandler(activityController.createActivity));
router.put('/activities/:id', asyncHandler(activityController.updateActivity));
router.delete('/activities/:id', asyncHandler(activityController.deleteActivity));

// Users routes
router.get('/users', asyncHandler(userController.getUsers));
router.get('/users/:id', asyncHandler(userController.getUser));
router.post('/users', asyncHandler(userController.createUser));
router.put('/users/:id', asyncHandler(userController.updateUser));
router.delete('/users/:id', asyncHandler(userController.deleteUser));

// Organizations routes
router.get('/organizations', asyncHandler(organizationController.getOrganizations));
router.get('/organizations/:id', asyncHandler(organizationController.getOrganization));
router.post('/organizations', asyncHandler(organizationController.createOrganization));
router.put('/organizations/:id', asyncHandler(organizationController.updateOrganization));

// Health check for business operations
router.get('/health/business', asyncHandler(async (req, res) => {
  const span = startSpanFromRequest(req, 'business.health_check');
  
  try {
    // Mock business health check
    const businessHealth = {
      status: 'healthy',
      services: {
        leads: { status: 'healthy', count: 1250 },
        deals: { status: 'healthy', count: 450 },
        activities: { status: 'healthy', count: 2340 },
        users: { status: 'healthy', count: 125 },
        organizations: { status: 'healthy', count: 3 },
      },
      metrics: {
        totalLeadsToday: 25,
        totalDealsToday: 12,
        totalRevenue: 750000,
        conversionRate: 0.15,
      },
      timestamp: new Date().toISOString(),
    };

    span.setTag('business.health', 'healthy');
    span.finish();

    res.json(businessHealth);
  } catch (error) {
    span.setTag('error', true);
    span.log({ error: error.message });
    throw error;
  }
}));

// Business metrics summary
router.get('/metrics/business', asyncHandler(async (req, res) => {
  const span = startSpanFromRequest(req, 'business.metrics');
  
  try {
    const timeRange = req.query.timeRange as string || '24h';
    
    const businessMetrics = {
      leads: {
        created: 125,
        qualified: 78,
        converted: 45,
        total: 1250,
      },
      deals: {
        created: 23,
        won: 12,
        lost: 8,
        total: 450,
        totalValue: 1250000,
      },
      activities: {
        calls: 156,
        emails: 234,
        meetings: 89,
        tasks: 445,
        total: 2340,
      },
      revenue: {
        today: 15000,
        thisWeek: 125000,
        thisMonth: 750000,
        projected: 9000000,
      },
      timeRange,
      timestamp: new Date().toISOString(),
    };

    span.setTag('business.metrics.range', timeRange);
    span.finish();

    res.json(businessMetrics);
  } catch (error) {
    span.setTag('error', true);
    span.log({ error: error.message });
    throw error;
  }
}));

export default router;