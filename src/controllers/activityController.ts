import { Request, Response } from 'express';
import { logger } from '@/observability/logging/logger';
import { startSpanFromRequest } from '@/observability/tracing/tracer';
import { NotFoundError, ValidationError } from '@/middleware';

// Mock database operations - in real implementation, these would use actual database
const mockDatabase = {
  activities: new Map(),
};

class ActivityController {
  async getActivities(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_activities');
    
    try {
      const activities = Array.from(mockDatabase.activities.values()).filter(activity => 
        activity.organizationId === req.context.organizationId
      );

      span.setTag('activities.count', activities.length);
      span.finish();

      logger.info('Retrieved activities', {
        requestId: req.context.requestId,
        organizationId: req.context.organizationId,
        count: activities.length,
      });

      res.json({
        activities,
        count: activities.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getActivity(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_activity');
    
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('Activity ID is required');
      }

      const activity = mockDatabase.activities.get(id);
      
      if (!activity || activity.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Activity not found');
      }

      span.setTag('activity.id', id);
      span.finish();

      res.json({
        activity,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async createActivity(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'create_activity');
    
    try {
      const {
        type,
        title,
        description,
        priority = 'medium',
        dueDate,
        leadId,
        dealId,
        customFields = {},
      } = req.body;

      if (!type || !title) {
        throw new ValidationError('Type and title are required');
      }

      const validTypes = ['call', 'email', 'meeting', 'task', 'note'];
      if (!validTypes.includes(type)) {
        throw new ValidationError(`Activity type must be one of: ${validTypes.join(', ')}`);
      }

      const validPriorities = ['low', 'medium', 'high', 'urgent'];
      if (!validPriorities.includes(priority)) {
        throw new ValidationError(`Priority must be one of: ${validPriorities.join(', ')}`);
      }

      const id = `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const activity = {
        id,
        type,
        title,
        description,
        status: 'pending',
        priority,
        dueDate,
        completedAt: null,
        leadId,
        dealId,
        organizationId: req.context.organizationId,
        assignedTo: req.context.userId,
        createdBy: req.context.userId,
        customFields,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.activities.set(id, activity);

      span.setTag('activity.id', id);
      span.setTag('activity.type', type);
      span.setTag('activity.priority', priority);
      span.finish();

      logger.info('Activity created', {
        requestId: req.context.requestId,
        activityId: id,
        organizationId: req.context.organizationId,
        type,
        priority,
        userId: req.context.userId,
      });

      res.status(201).json({
        activity,
        message: 'Activity created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async updateActivity(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'update_activity');
    
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        throw new ValidationError('Activity ID is required');
      }

      const activity = mockDatabase.activities.get(id);
      
      if (!activity || activity.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Activity not found');
      }

      const wasCompleted = activity.status === 'completed';
      const isCompleted = updates.status === 'completed';
      
      const updatedActivity = {
        ...activity,
        ...updates,
        ...(isCompleted && !wasCompleted && { completedAt: new Date().toISOString() }),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.activities.set(id, updatedActivity);

      span.setTag('activity.id', id);
      span.setTag('activity.status', updatedActivity.status);
      span.finish();

      logger.info('Activity updated', {
        requestId: req.context.requestId,
        activityId: id,
        organizationId: req.context.organizationId,
        updatedFields: Object.keys(updates),
      });

      res.json({
        activity: updatedActivity,
        message: 'Activity updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async deleteActivity(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'delete_activity');
    
    try {
      const { id } = req.params;

      if (!id) {
        throw new ValidationError('Activity ID is required');
      }

      const activity = mockDatabase.activities.get(id);
      
      if (!activity || activity.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Activity not found');
      }

      mockDatabase.activities.delete(id);

      span.setTag('activity.id', id);
      span.finish();

      logger.info('Activity deleted', {
        requestId: req.context.requestId,
        activityId: id,
        organizationId: req.context.organizationId,
      });

      res.json({
        message: 'Activity deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getActivitiesByType(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_activities_by_type');
    
    try {
      const activities = Array.from(mockDatabase.activities.values()).filter(activity => 
        activity.organizationId === req.context.organizationId
      );

      // Group activities by type
      const activitiesByType = activities.reduce((acc, activity) => {
        if (!acc[activity.type]) {
          acc[activity.type] = [];
        }
        acc[activity.type].push(activity);
        return acc;
      }, {} as Record<string, typeof activities>);

      // Get summary by type
      const summary = Object.entries(activitiesByType).map(([type, acts]) => ({
        type,
        count: acts.length,
        completed: acts.filter(a => a.status === 'completed').length,
        pending: acts.filter(a => a.status === 'pending').length,
        overdue: acts.filter(a => a.status === 'pending' && a.dueDate && new Date(a.dueDate) < new Date()).length,
      }));

      span.setTag('types.count', Object.keys(activitiesByType).length);
      span.setTag('activities.total', activities.length);
      span.finish();

      res.json({
        activitiesByType,
        summary,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getActivitiesByStatus(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_activities_by_status');
    
    try {
      const activities = Array.from(mockDatabase.activities.values()).filter(activity => 
        activity.organizationId === req.context.organizationId
      );

      // Group activities by status
      const activitiesByStatus = activities.reduce((acc, activity) => {
        if (!acc[activity.status]) {
          acc[activity.status] = [];
        }
        acc[activity.status].push(activity);
        return acc;
      }, {} as Record<string, typeof activities>);

      const summary = Object.entries(activitiesByStatus).map(([status, acts]) => ({
        status,
        count: acts.length,
        percentage: activities.length > 0 ? (acts.length / activities.length * 100).toFixed(1) : '0',
      }));

      span.setTag('statuses.count', Object.keys(activitiesByStatus).length);
      span.setTag('activities.total', activities.length);
      span.finish();

      res.json({
        activitiesByStatus,
        summary,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }
}

export default new ActivityController();