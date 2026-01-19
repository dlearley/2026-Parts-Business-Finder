import { DealRepository } from '../repositories/deal.repository';
import pool from '../database/connection';
import { Deal, DealStage, DealActivity, DealFilters, CreateDealRequest, UpdateDealRequest } from '../types/deal.types';

export class DealService {
  private dealRepository: DealRepository;

  constructor() {
    this.dealRepository = new DealRepository();
  }

  async convertLeadToDeal(leadId: string, userId: string): Promise<Deal> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get lead data
      const leadResult = await client.query(
        'SELECT * FROM leads WHERE lead_id = $1',
        [leadId]
      );
      
      if (leadResult.rows.length === 0) {
        throw new Error('Lead not found');
      }
      
      const lead = leadResult.rows[0];
      
      // Create or get account
      let accountId = null;
      if (lead.company_name) {
        const accountResult = await client.query(
          `INSERT INTO accounts (account_name, industry)
           VALUES ($1, $2)
           ON CONFLICT (account_name) DO UPDATE
           SET account_name = $1
           RETURNING account_id`,
          [lead.company_name, lead.industry]
        );
        accountId = accountResult.rows[0].account_id;
        
        // Create contact for the account
        await client.query(
          `INSERT INTO contacts (account_id, first_name, last_name, email, phone)
           VALUES ($1, $2, $3, $4, $5)`,
          [accountId, lead.first_name, lead.last_name, lead.email, lead.phone]
        );
      }
      
      // Create deal from lead
      const dealData: CreateDealRequest = {
        lead_id: leadId,
        account_id: accountId,
        title: `${lead.company_name || lead.email} - Deal`,
        description: `Deal converted from lead: ${lead.first_name} ${lead.last_name}`,
        primary_owner_id: userId
      };
      
      const deal = await this.dealRepository.createDeal(dealData, userId);
      
      // Update lead status to converted
      await client.query(
        `UPDATE leads SET lead_status = 'converted', updated_at = $1 WHERE lead_id = $2`,
        [new Date(), leadId]
      );
      
      await client.query('COMMIT');
      
      return deal;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getPipelineKanban(): Promise<any[]> {
    const query = `
      SELECT 
        ds.stage_id,
        ds.stage_name,
        ds.stage_order,
        ds.probability_default,
        COUNT(d.deal_id) as deals_count,
        COALESCE(SUM(d.amount_quoted), 0) as total_value,
        COALESCE(SUM(d.amount_quoted * d.probability / 100), 0) as weighted_value
      FROM deal_stages ds
      LEFT JOIN deals d ON ds.stage_id = d.current_stage AND d.status = 'open'
      WHERE ds.is_active = true
      GROUP BY ds.stage_id, ds.stage_name, ds.stage_order, ds.probability_default
      ORDER BY ds.stage_order
    `;
    
    const result = await pool.query(query);
    return result.rows;
  }

  async getPipelineSummary(): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as total_deals,
        COALESCE(SUM(amount_quoted), 0) as total_pipeline_value,
        COALESCE(SUM(amount_quoted * probability / 100), 0) as weighted_pipeline_value,
        AVG(probability) as average_probability,
        AVG(days_in_stage) as average_days_in_stage
      FROM deals
      WHERE status = 'open'
    `;
    
    const result = await pool.query(query);
    return result.rows[0];
  }

  async getForecast(period: 'monthly' | 'quarterly' | 'annual' = 'monthly'): Promise<any> {
    const query = `
      SELECT 
        DATE_TRUNC($1, expected_close_date) as period,
        COALESCE(SUM(amount_quoted * probability / 100), 0) as forecasted_value,
        COUNT(*) as deal_count
      FROM deals
      WHERE status = 'open' AND expected_close_date >= CURRENT_DATE
      GROUP BY DATE_TRUNC($1, expected_close_date)
      ORDER BY period
    `;
    
    const result = await pool.query(query, [period]);
    return result.rows;
  }

  async getDealVelocity(): Promise<any[]> {
    const query = `
      SELECT 
        ds.stage_name,
        AVG(d.days_in_stage) as average_days_in_stage,
        COUNT(d.deal_id) as deals_in_stage
      FROM deals d
      JOIN deal_stages ds ON d.current_stage = ds.stage_id
      WHERE d.status = 'open'
      GROUP BY ds.stage_id, ds.stage_name
      ORDER BY ds.stage_order
    `;
    
    const result = await pool.query(query);
    return result.rows;
  }

  async calculateDealHealthScore(dealId: string): Promise<number> {
    const client = await pool.connect();
    
    try {
      // Get deal data with activities
      const dealQuery = `
        SELECT d.*, ds.stage_name,
               COUNT(DISTINCT da.activity_id) as activity_count,
               MAX(da.activity_date) as last_activity_date
        FROM deals d
        JOIN deal_stages ds ON d.current_stage = ds.stage_id
        LEFT JOIN deal_activities da ON d.deal_id = da.deal_id
        WHERE d.deal_id = $1
        GROUP BY d.deal_id, ds.stage_name
      `;
      
      const dealResult = await client.query(dealQuery, [dealId]);
      
      if (dealResult.rows.length === 0) {
        throw new Error('Deal not found');
      }
      
      const deal = dealResult.rows[0];
      let healthScore = 50; // Base score
      
      // Activity recency (0-20 points)
      if (deal.last_activity_date) {
        const daysSinceActivity = Math.floor(
          (new Date().getTime() - new Date(deal.last_activity_date).getTime()) / (1000 * 60 * 60 * 24)
        );
        
        if (daysSinceActivity <= 7) healthScore += 20;
        else if (daysSinceActivity <= 14) healthScore += 15;
        else if (daysSinceActivity <= 30) healthScore += 10;
        else if (daysSinceActivity <= 60) healthScore += 5;
      }
      
      // Activity count (0-15 points)
      if (deal.activity_count >= 10) healthScore += 15;
      else if (deal.activity_count >= 5) healthScore += 10;
      else if (deal.activity_count >= 3) healthScore += 5;
      
      // Probability alignment with stage (0-15 points)
      const expectedProb = deal.probability_default;
      const actualProb = deal.probability;
      const probDiff = Math.abs(expectedProb - actualProb);
      
      if (probDiff <= 10) healthScore += 15;
      else if (probDiff <= 20) healthScore += 10;
      else if (probDiff <= 30) healthScore += 5;
      
      // Expected close date (0-20 points)
      if (deal.expected_close_date) {
        const daysUntilClose = Math.floor(
          (new Date(deal.expected_close_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
        );
        
        if (daysUntilClose >= 0 && daysUntilClose <= 90) healthScore += 20;
        else if (daysUntilClose > 90 && daysUntilClose <= 180) healthScore += 15;
        else if (daysUntilClose > 180) healthScore += 10;
        else healthScore -= 10; // Overdue
      }
      
      // Ensure score is between 0 and 100
      healthScore = Math.max(0, Math.min(100, healthScore));
      
      // Update deal with new health score
      await client.query(
        'UPDATE deals SET health_score = $1, updated_at = $2 WHERE deal_id = $3',
        [healthScore, new Date(), dealId]
      );
      
      return healthScore;
    } finally {
      client.release();
    }
  }

  async logActivity(activityData: any, dealId: string, userId: string): Promise<DealActivity> {
    const activity = await this.dealRepository.createActivity(activityData, dealId, userId);
    
    // Recalculate health score after activity
    await this.calculateDealHealthScore(dealId);
    
    return activity;
  }

  async bulkUpdateDeals(dealIds: string[], updates: any, userId: string): Promise<void> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      for (const dealId of dealIds) {
        await this.dealRepository.updateDeal(dealId, updates, userId);
      }
      
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}