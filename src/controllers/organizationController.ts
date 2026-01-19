import { Request, Response } from 'express';
import { logger } from '@/observability/logging/logger';
import { startSpanFromRequest } from '@/observability/tracing/tracer';
import { NotFoundError, ValidationError } from '@/middleware';

// Mock database operations - in real implementation, these would use actual database
const mockDatabase = {
  organizations: new Map(),
};

class OrganizationController {
  async getOrganizations(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_organizations');
    
    try {
      const organizations = Array.from(mockDatabase.organizations.values());

      span.setTag('organizations.count', organizations.length);
      span.finish();

      logger.info('Retrieved organizations', {
        requestId: req.context.requestId,
        count: organizations.length,
      });

      res.json({
        organizations,
        count: organizations.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getOrganization(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_organization');
    
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('Organization ID is required');
      }

      const organization = mockDatabase.organizations.get(id);
      
      if (!organization) {
        throw new NotFoundError('Organization not found');
      }

      span.setTag('organization.id', id);
      span.finish();

      res.json({
        organization,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async createOrganization(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'create_organization');
    
    try {
      const {
        name,
        domain,
        subscriptionTier = 'basic',
        settings = {},
      } = req.body;

      if (!name) {
        throw new ValidationError('Organization name is required');
      }

      // Check if domain already exists
      if (domain) {
        const existingOrg = Array.from(mockDatabase.organizations.values()).find(org => org.domain === domain);
        if (existingOrg) {
          throw new ValidationError('Organization with this domain already exists');
        }
      }

      const validTiers = ['basic', 'premium', 'enterprise'];
      if (!validTiers.includes(subscriptionTier)) {
        throw new ValidationError(`Subscription tier must be one of: ${validTiers.join(', ')}`);
      }

      const id = `org_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const organization = {
        id,
        name,
        domain,
        subscriptionTier,
        settings,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.organizations.set(id, organization);

      span.setTag('organization.id', id);
      span.setTag('organization.name', name);
      span.setTag('organization.tier', subscriptionTier);
      span.finish();

      logger.info('Organization created', {
        requestId: req.context.requestId,
        organizationId: id,
        name,
        subscriptionTier,
        userId: req.context.userId,
      });

      res.status(201).json({
        organization,
        message: 'Organization created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async updateOrganization(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'update_organization');
    
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        throw new ValidationError('Organization ID is required');
      }

      const organization = mockDatabase.organizations.get(id);
      
      if (!organization) {
        throw new NotFoundError('Organization not found');
      }

      // Check if domain is being updated and if it already exists
      if (updates.domain && updates.domain !== organization.domain) {
        const existingOrg = Array.from(mockDatabase.organizations.values()).find(org => 
          org.domain === updates.domain && org.id !== id
        );

        if (existingOrg) {
          throw new ValidationError('Organization with this domain already exists');
        }
      }

      // Validate subscription tier if being updated
      if (updates.subscriptionTier) {
        const validTiers = ['basic', 'premium', 'enterprise'];
        if (!validTiers.includes(updates.subscriptionTier)) {
          throw new ValidationError(`Subscription tier must be one of: ${validTiers.join(', ')}`);
        }
      }

      const updatedOrganization = {
        ...organization,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.organizations.set(id, updatedOrganization);

      span.setTag('organization.id', id);
      span.setTag('organization.name', updatedOrganization.name);
      span.finish();

      logger.info('Organization updated', {
        requestId: req.context.requestId,
        organizationId: id,
        updatedFields: Object.keys(updates),
        userId: req.context.userId,
      });

      res.json({
        organization: updatedOrganization,
        message: 'Organization updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getOrganizationStats(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_organization_stats');
    
    try {
      const { id } = req.params;

      if (!id) {
        throw new ValidationError('Organization ID is required');
      }

      const organization = mockDatabase.organizations.get(id);
      
      if (!organization) {
        throw new NotFoundError('Organization not found');
      }

      // Mock organization statistics
      const stats = {
        users: 125,
        leads: 1250,
        deals: 450,
        activities: 2340,
        revenue: 750000,
        conversionRate: 0.15,
        avgDealSize: 2500,
        salesCycle: 45, // days
        subscription: {
          tier: organization.subscriptionTier,
          features: organization.subscriptionTier === 'enterprise' 
            ? ['advanced_reporting', 'api_access', 'custom_fields', 'priority_support']
            : organization.subscriptionTier === 'premium'
            ? ['api_access', 'custom_fields']
            : ['basic_features'],
          limits: organization.subscriptionTier === 'enterprise'
            ? { users: 'unlimited', storage: 'unlimited' }
            : organization.subscriptionTier === 'premium'
            ? { users: 100, storage: '10GB' }
            : { users: 10, storage: '1GB' },
        },
      };

      span.setTag('organization.id', id);
      span.setTag('organization.tier', organization.subscriptionTier);
      span.finish();

      res.json({
        organizationId: id,
        stats,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }
}

export default new OrganizationController();