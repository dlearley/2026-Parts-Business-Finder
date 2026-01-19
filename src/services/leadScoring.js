const axios = require('axios');
const logger = require('../utils/logger');
const config = require('../config');

class LeadScoringService {
  constructor(database) {
    this.database = database;
  }

  // Calculate lead qualification score based on search behavior
  calculateSearchScore(searchPattern) {
    const {
      searches_30d = 0,
      unique_parts = 0,
      result_clicks = 0,
      import_count = 0
    } = searchPattern;

    let score = 0;

    // Search frequency score (0-30 points)
    if (searches_30d >= 20) score += 30;
    else if (searches_30d >= 10) score += 25;
    else if (searches_30d >= 5) score += 20;
    else if (searches_30d >= 2) score += 10;

    // Part diversity score (0-25 points)
    if (unique_parts >= 50) score += 25;
    else if (unique_parts >= 25) score += 20;
    else if (unique_parts >= 10) score += 15;
    else if (unique_parts >= 5) score += 10;

    // Engagement score (0-25 points)
    const clickRate = searches_30d > 0 ? result_clicks / searches_30d : 0;
    if (clickRate >= 0.8) score += 25;
    else if (clickRate >= 0.6) score += 20;
    else if (clickRate >= 0.4) score += 15;
    else if (clickRate >= 0.2) score += 10;

    // Business indicator score (0-20 points)
    if (import_count >= 5) score += 20;
    else if (import_count >= 2) score += 15;
    else if (import_count >= 1) score += 10;

    return Math.min(score, 100); // Cap at 100
  }

  // Identify buying signals from search patterns
  identifyBuyingSignals(searchPattern) {
    const signals = [];

    // High frequency searches
    if (searchPattern.searches_30d >= 15) {
      signals.push({
        type: 'high_search_frequency',
        strength: 'strong',
        description: 'High frequency of searches indicates active research',
        score_boost: 10
      });
    }

    // Recent import activity
    if (searchPattern.import_count >= 3) {
      signals.push({
        type: 'recent_imports',
        strength: 'strong',
        description: 'Recent import activity indicates wholesale intent',
        score_boost: 15
      });
    }

    // High engagement with search results
    const clickRate = searchPattern.searches_30d > 0 ? 
      searchPattern.result_clicks / searchPattern.searches_30d : 0;
    
    if (clickRate >= 0.7) {
      signals.push({
        type: 'high_engagement',
        strength: 'medium',
        description: 'High click-through rate on search results',
        score_boost: 8
      });
    }

    // Diverse parts research
    if (searchPattern.unique_parts >= 30) {
      signals.push({
        type: 'diverse_research',
        strength: 'medium',
        description: 'Researching multiple part types indicates comprehensive needs',
        score_boost: 5
      });
    }

    return signals;
  }

  // Auto-qualify lead based on search behavior
  async autoQualifyLead(customerId, searchPattern) {
    const score = this.calculateSearchScore(searchPattern);
    const threshold = config.leadManagement.qualificationThreshold;
    const buyingSignals = this.identifyBuyingSignals(searchPattern);

    const isQualified = score >= threshold;

    if (isQualified) {
      // Create or update lead
      const existingLeads = this.database.getLeadsByCustomer(customerId);
      const existingQualified = existingLeads.find(lead => 
        lead.status === 'qualified' || lead.status === 'auto_qualified'
      );

      if (existingQualified) {
        // Update existing qualified lead
        const updatedLead = this.database.updateLead(existingQualified.id, {
          qualification_score: score,
          search_pattern: searchPattern,
          buying_signals: buyingSignals,
          last_activity: new Date().toISOString()
        });

        logger.info('Updated existing qualified lead', {
          leadId: existingQualified.id,
          customerId,
          score
        });

        return updatedLead;
      } else {
        // Create new qualified lead
        const lead = this.database.createLead({
          customer_id: customerId,
          email: 'customer@example.com', // Would come from customer data
          company: 'Customer Company', // Would come from customer data
          status: 'auto_qualified',
          qualification_score: score,
          search_pattern: searchPattern,
          buying_signals: buyingSignals,
          last_activity: new Date().toISOString()
        });

        logger.info('Created new auto-qualified lead', {
          leadId: lead.id,
          customerId,
          score
        });

        // Auto-assign lead if configured
        if (config.leadManagement.autoAssignLeads) {
          await this.autoAssignLead(lead.id);
        }

        return lead;
      }
    }

    return null;
  }

  // Auto-assign lead to sales rep
  async autoAssignLead(leadId) {
    const salesReps = this.database.getSalesReps();
    
    if (salesReps.length === 0) {
      logger.warn('No active sales reps available for lead assignment');
      return null;
    }

    let assignedRep;

    switch (config.leadManagement.assignmentStrategy) {
      case 'round-robin':
        assignedRep = this.selectRoundRobinRep(salesReps);
        break;
      case 'territory':
        // Territory-based assignment would require customer territory info
        assignedRep = salesReps[0];
        break;
      default:
        assignedRep = salesReps[0];
    }

    if (assignedRep) {
      const updatedLead = this.database.updateLead(leadId, {
        assigned_to: assignedRep.id,
        status: 'assigned',
        assigned_at: new Date().toISOString()
      });

      logger.info('Lead auto-assigned to sales rep', {
        leadId,
        repId: assignedRep.id,
        repName: assignedRep.name
      });

      return updatedLead;
    }

    return null;
  }

  // Round-robin sales rep selection
  selectRoundRobinRep(salesReps) {
    // Simple implementation - in production, track assignment counts
    return salesReps[Math.floor(Math.random() * salesReps.length)];
  }

  // Get lead scoring analytics
  getLeadScoringAnalytics() {
    const leads = Array.from(this.database.leads.values());
    
    const analytics = {
      total_leads: leads.length,
      qualified_leads: leads.filter(l => l.status === 'qualified' || l.status === 'auto_qualified').length,
      avg_score: 0,
      score_distribution: {
        '90-100': 0,
        '80-89': 0,
        '70-79': 0,
        '60-69': 0,
        '0-59': 0
      },
      buying_signals: {},
      top_performing_customers: []
    };

    if (leads.length > 0) {
      const scores = leads.map(l => l.qualification_score).filter(s => s > 0);
      analytics.avg_score = scores.length > 0 ? 
        (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(2) : 0;

      // Score distribution
      leads.forEach(lead => {
        if (lead.qualification_score >= 90) analytics.score_distribution['90-100']++;
        else if (lead.qualification_score >= 80) analytics.score_distribution['80-89']++;
        else if (lead.qualification_score >= 70) analytics.score_distribution['70-79']++;
        else if (lead.qualification_score >= 60) analytics.score_distribution['60-69']++;
        else analytics.score_distribution['0-59']++;
      });
    }

    return analytics;
  }
}

class CRMSyncService {
  constructor(database) {
    this.database = database;
  }

  // Sync customer data from Parts Finder to CRM
  async syncCustomerToCRM(customerId) {
    try {
      const customer = this.database.getCustomer(customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      // Create or update customer in CRM
      const crmResponse = await axios.post(`${config.externalServices.crmApiUrl}/api/customers`, {
        customer_id: customer.id,
        email: customer.email,
        company: customer.company,
        search_behavior: customer.search_behavior,
        external_data: customer.crm_data
      }, {
        timeout: 10000
      });

      if (crmResponse.status === 200) {
        logger.info('Customer synced to CRM successfully', {
          customerId,
          crmCustomerId: crmResponse.data.id
        });
        return crmResponse.data;
      } else {
        throw new Error(`CRM sync failed with status ${crmResponse.status}`);
      }

    } catch (error) {
      logger.error('Failed to sync customer to CRM:', error);
      throw error;
    }
  }

  // Create lead in CRM
  async createLeadInCRM(leadId) {
    try {
      const lead = this.database.getLead(leadId);
      if (!lead) {
        throw new Error('Lead not found');
      }

      const customer = this.database.getCustomer(lead.customer_id);
      if (!customer) {
        throw new Error('Customer not found');
      }

      const crmResponse = await axios.post(`${config.externalServices.crmApiUrl}/api/leads`, {
        lead_id: lead.id,
        customer_id: lead.customer_id,
        email: lead.email,
        company: lead.company,
        qualification_score: lead.qualification_score,
        search_pattern: lead.search_pattern,
        buying_signals: lead.buying_signals,
        assigned_to: lead.assigned_to,
        status: lead.status
      }, {
        timeout: 10000
      });

      if (crmResponse.status === 201) {
        logger.info('Lead created in CRM successfully', {
          leadId,
          crmLeadId: crmResponse.data.id
        });

        // Update local lead with CRM ID
        this.database.updateLead(leadId, {
          crm_id: crmResponse.data.id
        });

        return crmResponse.data;
      } else {
        throw new Error(`CRM lead creation failed with status ${crmResponse.status}`);
      }

    } catch (error) {
      logger.error('Failed to create lead in CRM:', error);
      throw error;
    }
  }

  // Update lead status from CRM events
  async updateLeadFromCRM(crmLeadId, updates) {
    try {
      // Find lead by CRM ID
      const leads = Array.from(this.database.leads.values());
      const lead = leads.find(l => l.crm_id === crmLeadId);

      if (!lead) {
        logger.warn('Lead not found for CRM update', { crmLeadId });
        return null;
      }

      // Update lead with CRM data
      const updatedLead = this.database.updateLead(lead.id, {
        ...updates,
        last_sync_at: new Date().toISOString()
      });

      logger.info('Lead updated from CRM event', {
        leadId: lead.id,
        crmLeadId,
        updates
      });

      return updatedLead;

    } catch (error) {
      logger.error('Failed to update lead from CRM:', error);
      throw error;
    }
  }

  // Enrich customer data from CRM
  async enrichCustomerFromCRM(customerId, enrichmentData) {
    try {
      const customer = this.database.getCustomer(customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      const enrichedCustomer = this.database.updateCustomer(customerId, {
        crm_data: {
          ...customer.crm_data,
          ...enrichmentData,
          last_enriched_at: new Date().toISOString()
        }
      });

      logger.info('Customer enriched from CRM', {
        customerId,
        enrichmentData
      });

      return enrichedCustomer;

    } catch (error) {
      logger.error('Failed to enrich customer from CRM:', error);
      throw error;
    }
  }

  // Get sync status and health
  getSyncHealth() {
    const leads = Array.from(this.database.leads.values());
    const customers = Array.from(this.database.customers.values());
    
    const stats = {
      total_leads: leads.length,
      leads_with_crm_id: leads.filter(l => l.crm_id).length,
      total_customers: customers.length,
      customers_with_crm_data: customers.filter(c => c.crm_data && Object.keys(c.crm_data).length > 0).length,
      last_sync_times: {
        latest_lead_sync: Math.max(...leads.map(l => new Date(l.updated_at || l.created_at)).filter(d => !isNaN(d)).map(d => d.getTime()), 0),
        latest_customer_sync: Math.max(...customers.map(c => new Date(c.updated_at || c.created_at)).filter(d => !isNaN(d)).map(d => d.getTime()), 0)
      }
    };

    return {
      status: 'healthy',
      stats,
      health_percentage: ((stats.leads_with_crm_id + stats.customers_with_crm_data) / (stats.total_leads + stats.total_customers) * 100).toFixed(2)
    };
  }
}

module.exports = {
  LeadScoringService,
  CRMSyncService
};