import { Request, Response } from 'express';
import { logger } from '@/observability/logging/logger';
import { recordDealCreated, recordDealClosed, recordRevenue } from '@/observability/metrics/collector';
import { startSpanFromRequest } from '@/observability/tracing/tracer';
import { NotFoundError, ValidationError } from '@/middleware';

// Mock database operations - in real implementation, these would use actual database
const mockDatabase = {
  deals: new Map(),
};

class DealController {
  async getDeals(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_deals');
    
    try {
      const deals = Array.from(mockDatabase.deals.values()).filter(deal => 
        deal.organizationId === req.context.organizationId
      );

      span.setTag('deals.count', deals.length);
      span.finish();

      logger.info('Retrieved deals', {
        requestId: req.context.requestId,
        organizationId: req.context.organizationId,
        count: deals.length,
      });

      res.json({
        deals,
        count: deals.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getDeal(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_deal');
    
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('Deal ID is required');
      }

      const deal = mockDatabase.deals.get(id);
      
      if (!deal || deal.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Deal not found');
      }

      span.setTag('deal.id', id);
      span.finish();

      res.json({
        deal,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async createDeal(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'create_deal');
    
    try {
      const {
        title,
        description,
        value,
        currency = 'USD',
        stage,
        probability = 0,
        expectedCloseDate,
        leadId,
        customFields = {},
      } = req.body;

      if (!title || !stage) {
        throw new ValidationError('Title and stage are required');
      }

      if (value && value < 0) {
        throw new ValidationError('Deal value must be positive');
      }

      const id = `deal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const deal = {
        id,
        title,
        description,
        value,
        currency,
        stage,
        probability,
        expectedCloseDate,
        actualCloseDate: null,
        leadId,
        organizationId: req.context.organizationId,
        assignedTo: req.context.userId,
        customFields,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.deals.set(id, deal);

      // Record business metrics
      recordDealCreated(req.context.organizationId, stage);

      span.setTag('deal.id', id);
      span.setTag('deal.stage', stage);
      span.setTag('deal.value', value);
      span.finish();

      logger.business('Deal created', {
        requestId: req.context.requestId,
        dealId: id,
        organizationId: req.context.organizationId,
        stage,
        value,
        userId: req.context.userId,
      });

      res.status(201).json({
        deal,
        message: 'Deal created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async updateDeal(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'update_deal');
    
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        throw new ValidationError('Deal ID is required');
      }

      const deal = mockDatabase.deals.get(id);
      
      if (!deal || deal.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Deal not found');
      }

      const wasClosed = deal.stage === 'closed_won' || deal.stage === 'closed_lost';
      const isClosed = updates.stage === 'closed_won' || updates.stage === 'closed_lost';
      
      const updatedDeal = {
        ...deal,
        ...updates,
        ...(isClosed && !wasClosed && { actualCloseDate: new Date().toISOString() }),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.deals.set(id, updatedDeal);

      // Record metrics for closed deals
      if (isClosed && !wasClosed && deal.stage !== updates.stage) {
        if (updates.stage === 'closed_won') {
          recordDealClosed(req.context.organizationId, 'won');
          if (deal.value) {
            recordRevenue(req.context.organizationId, deal.value, deal.currency);
          }
        } else if (updates.stage === 'closed_lost') {
          recordDealClosed(req.context.organizationId, 'lost');
        }
      }

      span.setTag('deal.id', id);
      span.setTag('deal.stage', updatedDeal.stage);
      span.finish();

      logger.info('Deal updated', {
        requestId: req.context.requestId,
        dealId: id,
        organizationId: req.context.organizationId,
        updatedFields: Object.keys(updates),
      });

      res.json({
        deal: updatedDeal,
        message: 'Deal updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async deleteDeal(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'delete_deal');
    
    try {
      const { id } = req.params;

      if (!id) {
        throw new ValidationError('Deal ID is required');
      }

      const deal = mockDatabase.deals.get(id);
      
      if (!deal || deal.organizationId !== req.context.organizationId) {
        throw new NotFoundError('Deal not found');
      }

      mockDatabase.deals.delete(id);

      span.setTag('deal.id', id);
      span.finish();

      logger.info('Deal deleted', {
        requestId: req.context.requestId,
        dealId: id,
        organizationId: req.context.organizationId,
      });

      res.json({
        message: 'Deal deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getDealsByStage(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_deals_by_stage');
    
    try {
      const deals = Array.from(mockDatabase.deals.values()).filter(deal => 
        deal.organizationId === req.context.organizationId
      );

      // Group deals by stage
      const dealsByStage = deals.reduce((acc, deal) => {
        if (!acc[deal.stage]) {
          acc[deal.stage] = [];
        }
        acc[deal.stage].push(deal);
        return acc;
      }, {} as Record<string, typeof deals>);

      span.setTag('stages.count', Object.keys(dealsByStage).length);
      span.setTag('deals.total', deals.length);
      span.finish();

      res.json({
        dealsByStage,
        summary: {
          totalDeals: deals.length,
          totalValue: deals.reduce((sum, deal) => sum + (deal.value || 0), 0),
          stages: Object.keys(dealsByStage).map(stage => ({
            stage,
            count: dealsByStage[stage].length,
            value: dealsByStage[stage].reduce((sum, deal) => sum + (deal.value || 0), 0),
          })),
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getDealsPipeline(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_deals_pipeline');
    
    try {
      const deals = Array.from(mockDatabase.deals.values()).filter(deal => 
        deal.organizationId === req.context.organizationId && 
        deal.stage !== 'closed_won' && 
        deal.stage !== 'closed_lost'
      );

      const pipelineStages = [
        'prospecting',
        'qualification', 
        'proposal',
        'negotiation'
      ];

      const pipeline = pipelineStages.map(stage => {
        const stageDeals = deals.filter(deal => deal.stage === stage);
        return {
          stage,
          count: stageDeals.length,
          value: stageDeals.reduce((sum, deal) => sum + (deal.value || 0), 0),
          avgValue: stageDeals.length > 0 
            ? stageDeals.reduce((sum, deal) => sum + (deal.value || 0), 0) / stageDeals.length 
            : 0,
          deals: stageDeals,
        };
      });

      span.setTag('pipeline.stages', pipelineStages.length);
      span.setTag('pipeline.total_value', pipeline.reduce((sum, stage) => sum + stage.value, 0));
      span.finish();

      res.json({
        pipeline,
        summary: {
          totalDeals: deals.length,
          totalValue: pipeline.reduce((sum, stage) => sum + stage.value, 0),
          avgDealValue: deals.length > 0 
            ? pipeline.reduce((sum, stage) => sum + stage.value, 0) / deals.length 
            : 0,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }
}

export default new DealController();