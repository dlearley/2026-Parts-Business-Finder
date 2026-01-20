import { Request, Response } from 'express';
import { logger } from '@/observability/logging/logger';
import { recordLeadCreated } from '@/observability/metrics/collector';
import { startSpanFromRequest } from '@/observability/tracing/tracer';
import { retryManager } from '@/observability/error-handling/retry-manager';
import { circuitBreakerRegistry } from '@/observability/error-handling/circuit-breaker';
import { NotFoundError, ValidationError } from '@/middleware';

// Mock database operations - in real implementation, these would use actual database
const mockDatabase = {
  leads: new Map(),
};

class LeadController {
  async getLeads(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_leads');
    
    try {
      // Simulate database query with tracing
      const querySpan = span.child('database.query');
      await new Promise(resolve => setTimeout(resolve, 10)); // Simulate query time
      
      const leads = Array.from(mockDatabase.leads.values()).filter(lead => 
        lead.organizationId === req.context.organizationId
      );

      querySpan.finish();
      span.setTag('leads.count', leads.length);
      span.finish();

      logger.info('Retrieved leads', {
        requestId: req.context.requestId,
        organizationId: req.context.organizationId,
        count: leads.length,
      });

      res.json({
        leads,
        count: leads.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Failed to retrieve leads', {
        requestId: req.context.requestId,
        error: error.message,
      });
      throw error;
    }
  }

  async getLead(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_lead');
    
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('Lead ID is required');
      }

      const lead = mockDatabase.leads.get(id);
      
      if (!lead) {
        throw new NotFoundError('Lead not found');
      }

      // Check organization access
      if (lead.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Lead not found');
      }

      span.setTag('lead.id', id);
      span.finish();

      logger.info('Retrieved lead', {
        requestId: req.context.requestId,
        leadId: id,
        organizationId: req.context.organizationId,
      });

      res.json({
        lead,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Failed to retrieve lead', {
        requestId: req.context.requestId,
        leadId: req.params.id,
        error: error.message,
      });
      throw error;
    }
  }

  async createLead(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'create_lead');
    
    try {
      const {
        firstName,
        lastName,
        email,
        phone,
        company,
        title,
        source,
        customFields = {},
      } = req.body;

      // Validation
      if (!firstName || !lastName || !email) {
        throw new ValidationError('First name, last name, and email are required');
      }

      // Generate ID (in real implementation, use UUID)
      const id = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const lead = {
        id,
        firstName,
        lastName,
        email,
        phone,
        company,
        title,
        source,
        status: 'new',
        organizationId: req.context.organizationId,
        assignedTo: req.context.userId,
        customFields,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Store in mock database
      mockDatabase.leads.set(id, lead);

      // Record business metrics
      recordLeadCreated(req.context.organizationId, source);

      // Trace business operation
      span.setTag('lead.id', id);
      span.setTag('lead.source', source);
      span.setTag('lead.organization', req.context.organizationId);
      span.finish();

      // Log business event
      logger.business('Lead created', {
        requestId: req.context.requestId,
        leadId: id,
        organizationId: req.context.organizationId,
        source,
        userId: req.context.userId,
      });

      res.status(201).json({
        lead,
        message: 'Lead created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Failed to create lead', {
        requestId: req.context.requestId,
        error: error.message,
      });
      throw error;
    }
  }

  async updateLead(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'update_lead');
    
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        throw new ValidationError('Lead ID is required');
      }

      const lead = mockDatabase.leads.get(id);
      
      if (!lead) {
        throw new NotFoundError('Lead not found');
      }

      // Check organization access
      if (lead.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Lead not found');
      }

      // Update lead
      const updatedLead = {
        ...lead,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.leads.set(id, updatedLead);

      span.setTag('lead.id', id);
      span.finish();

      logger.info('Lead updated', {
        requestId: req.context.requestId,
        leadId: id,
        organizationId: req.context.organizationId,
        updatedFields: Object.keys(updates),
      });

      res.json({
        lead: updatedLead,
        message: 'Lead updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Failed to update lead', {
        requestId: req.context.requestId,
        leadId: req.params.id,
        error: error.message,
      });
      throw error;
    }
  }

  async deleteLead(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'delete_lead');
    
    try {
      const { id } = req.params;

      if (!id) {
        throw new ValidationError('Lead ID is required');
      }

      const lead = mockDatabase.leads.get(id);
      
      if (!lead) {
        throw new NotFoundError('Lead not found');
      }

      // Check organization access
      if (lead.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Lead not found');
      }

      // Delete lead
      mockDatabase.leads.delete(id);

      span.setTag('lead.id', id);
      span.finish();

      logger.info('Lead deleted', {
        requestId: req.context.requestId,
        leadId: id,
        organizationId: req.context.organizationId,
      });

      res.json({
        message: 'Lead deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Failed to delete lead', {
        requestId: req.context.requestId,
        leadId: req.params.id,
        error: error.message,
      });
      throw error;
    }
  }

  // Example of using retry logic
  async syncLeadWithExternalService(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'sync_lead_external');
    
    try {
      const { id } = req.params;

      const result = await retryManager.execute(
        async () => {
          // Simulate external API call that might fail
          if (Math.random() < 0.3) {
            throw new Error('External service temporarily unavailable');
          }
          return { success: true, data: 'Sync completed' };
        },
        {
          maxAttempts: 3,
          initialDelay: 1000,
          maxDelay: 5000,
        },
        {
          service: 'external_api',
          operation: 'sync_lead',
        }
      );

      if (result.success) {
        logger.info('Lead sync successful', {
          requestId: req.context.requestId,
          leadId: id,
          attempts: result.attempts,
        });

        res.json({
          message: 'Lead synced successfully',
          attempts: result.attempts,
          timestamp: new Date().toISOString(),
        });
      } else {
        throw result.error;
      }
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      logger.error('Lead sync failed', {
        requestId: req.context.requestId,
        leadId: req.params.id,
        error: error.message,
      });
      throw error;
    }
  }

  // Example of using circuit breaker
  async getLeadWithCircuitBreaker(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_lead_circuit_breaker');
    
    try {
      const { id } = req.params;
      const breaker = circuitBreakerRegistry.getBreaker('lead-service', 'get');

      const lead = await breaker.execute(async () => {
        // Simulate service call that might fail
        if (Math.random() < 0.7) {
          throw new Error('Service temporarily unavailable');
        }
        
        const lead = mockDatabase.leads.get(id);
        if (!lead || lead.organizationId !== req.context.organizationId) {
          throw new NotFoundError('Lead not found');
        }
        
        return lead;
      });

      span.setTag('lead.id', id);
      span.finish();

      res.json({
        lead,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      
      if ((error as any).circuitBreakerOpen) {
        logger.warn('Circuit breaker is open for lead service', {
          requestId: req.context.requestId,
          leadId: req.params.id,
        });
      }

      throw error;
    }
  }
}

export default new LeadController();