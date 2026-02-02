import { DatabaseService } from './database';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export interface ScoringWeights {
  quality: number;      // 30%
  reliability: number;  // 30%
  responsiveness: number; // 20%
  price: number;       // 15%
  growth: number;      // 5%
}

export interface VendorScore {
  overall_score: number;
  quality_score: number;
  reliability_score: number;
  responsiveness_score: number;
  price_score: number;
  growth_score: number;
  tier: 'platinum' | 'gold' | 'silver' | 'bronze';
  trend: 'improving' | 'stable' | 'declining';
}

export class ScoringService {
  private db: DatabaseService;
  private readonly weights: ScoringWeights;

  constructor(db: DatabaseService) {
    this.db = db;
    this.weights = {
      quality: 0.30,
      reliability: 0.30,
      responsiveness: 0.20,
      price: 0.15,
      growth: 0.05
    };
  }

  public async initialize(): Promise<void> {
    logger.info('Initializing Vendor Scoring Service');
    
    // Calculate scores for all active vendors
    await this.calculateAllVendorScores();
    
    logger.info('Vendor Scoring Service initialized');
  }

  /**
   * Calculate vendor scores for all active vendors
   */
  public async calculateAllVendorScores(): Promise<void> {
    try {
      logger.info('Starting batch score calculation for all vendors');
      
      // Get all active vendors
      const vendorsQuery = `
        SELECT vendor_id, name FROM vendors WHERE status = 'active'
      `;
      const vendors = await this.db.query(vendorsQuery);
      
      const results = [];
      
      for (const vendor of vendors.rows) {
        try {
          const score = await this.calculateVendorScore(vendor.vendor_id);
          
          if (score) {
            // Store scorecard
            await this.storeScorecard(vendor.vendor_id, score);
            results.push({
              vendor_id: vendor.vendor_id,
              vendor_name: vendor.name,
              overall_score: score.overall_score,
              tier: score.tier
            });
          }
        } catch (error) {
          logger.error(`Failed to calculate score for vendor ${vendor.vendor_id}:`, error);
        }
      }
      
      logger.info(`Batch score calculation completed. Processed ${results.length} vendors.`);
      return results;
      
    } catch (error) {
      logger.error('Failed to calculate vendor scores:', error);
      throw error;
    }
  }

  /**
   * Calculate score for a specific vendor
   */
  public async calculateVendorScore(vendorId: string): Promise<VendorScore | null> {
    try {
      // Get performance data for the last 30 days
      const performanceData = await this.getPerformanceData(vendorId, 30);
      
      if (!performanceData) {
        logger.warn(`No performance data found for vendor ${vendorId}`);
        return null;
      }

      // Calculate component scores
      const qualityScore = this.calculateQualityScore(performanceData);
      const reliabilityScore = this.calculateReliabilityScore(performanceData);
      const responsivenessScore = await this.calculateResponsivenessScore(vendorId, 30);
      const priceScore = await this.calculatePriceScore(vendorId);
      const growthScore = await this.calculateGrowthScore(vendorId);

      // Calculate weighted overall score
      const overallScore = (
        qualityScore * this.weights.quality +
        reliabilityScore * this.weights.reliability +
        responsivenessScore * this.weights.responsiveness +
        priceScore * this.weights.price +
        growthScore * this.weights.growth
      );

      // Determine tier
      const tier = this.determineTier(overallScore);
      
      // Calculate trend (vs 30 days ago)
      const trend = await this.calculateTrend(vendorId);

      return {
        overall_score: Math.round(overallScore * 100) / 100,
        quality_score: Math.round(qualityScore * 100) / 100,
        reliability_score: Math.round(reliabilityScore * 100) / 100,
        responsiveness_score: Math.round(responsivenessScore * 100) / 100,
        price_score: Math.round(priceScore * 100) / 100,
        growth_score: Math.round(growthScore * 100) / 100,
        tier,
        trend
      };

    } catch (error) {
      logger.error(`Failed to calculate score for vendor ${vendorId}:`, error);
      return null;
    }
  }

  /**
   * Get performance data for scoring calculation
   */
  private async getPerformanceData(vendorId: string, days: number): Promise<any> {
    const query = `
      SELECT 
        AVG(on_time_delivery_pct) as avg_on_time,
        AVG(average_lead_time_days) as avg_lead_time,
        AVG(availability_pct) as avg_availability,
        AVG(defect_rate_pct) as avg_defect_rate,
        AVG(return_rate_pct) as avg_return_rate,
        SUM(orders_shipped) as total_orders,
        SUM(orders_on_time) as orders_on_time,
        SUM(defective_items) as total_defects,
        SUM(returned_items) as total_returns,
        SUM(revenue) as total_revenue
      FROM vendor_performance_daily
      WHERE vendor_id = $1 
        AND date >= CURRENT_DATE - INTERVAL '${days} days'
    `;
    
    const result = await this.db.query(query, [vendorId]);
    return result.rows[0];
  }

  /**
   * Calculate Quality Score (30% of total)
   * Components:
   * - Defect Rate (15%)
   * - Return Rate (10%)
   * - Quality Trends (5%)
   */
  private calculateQualityScore(performanceData: any): number {
    const avgDefectRate = performanceData.avg_defect_rate || 0;
    const avgReturnRate = performanceData.avg_return_rate || 0;
    
    // Defect Rate Score (0-100, higher is better)
    // 0% defects = 100 points, 10% defects = 0 points
    const defectScore = Math.max(0, 100 - (avgDefectRate * 10));
    
    // Return Rate Score (0-100, higher is better)
    // 0% returns = 100 points, 5% returns = 0 points
    const returnScore = Math.max(0, 100 - (avgReturnRate * 20));
    
    // Quality trend score (placeholder for now)
    const trendScore = 75; // Could be improved with historical data
    
    return (defectScore * 0.6) + (returnScore * 0.3) + (trendScore * 0.1);
  }

  /**
   * Calculate Reliability Score (30% of total)
   * Components:
   * - On-Time Delivery % (15%)
   * - Lead Time Accuracy (10%)
   * - Availability Rate (5%)
   */
  private calculateReliabilityScore(performanceData: any): number {
    const avgOnTime = performanceData.avg_on_time || 0;
    const avgLeadTime = performanceData.avg_lead_time || 0;
    const avgAvailability = performanceData.avg_availability || 0;
    
    // On-time delivery score (0-100)
    // 100% on-time = 100 points, 70% on-time = 0 points
    const onTimeScore = Math.max(0, Math.min(100, ((avgOnTime - 70) / 30) * 100));
    
    // Lead time score (0-100) - shorter is better
    // 7 days = 100 points, 30+ days = 0 points
    const leadTimeScore = Math.max(0, 100 - ((avgLeadTime - 7) / 23) * 100);
    
    // Availability score (0-100)
    // 100% availability = 100 points, 80% availability = 0 points
    const availabilityScore = Math.max(0, Math.min(100, ((avgAvailability - 80) / 20) * 100));
    
    return (onTimeScore * 0.5) + (leadTimeScore * 0.3) + (availabilityScore * 0.2);
  }

  /**
   * Calculate Responsiveness Score (20% of total)
   * Components:
   * - Response Time (10%)
   * - Resolution Time (7%)
   * - Communication Rating (3%)
   */
  private async calculateResponsivenessScore(vendorId: string, days: number): Promise<number> {
    // Get issue resolution data
    const query = `
      SELECT 
        AVG(response_time_hours) as avg_response_time,
        AVG(resolution_time_hours) as avg_resolution_time,
        AVG(CASE WHEN status = 'resolved' THEN 100 ELSE 50 END) as communication_rating
      FROM vendor_performance_daily vpd
      LEFT JOIN vendor_issues vi ON vpd.vendor_id = vi.vendor_id
        AND DATE(vi.created_at) = vpd.date
      WHERE vpd.vendor_id = $1 
        AND vpd.date >= CURRENT_DATE - INTERVAL '${days} days'
    `;
    
    const result = await this.db.query(query, [vendorId]);
    const data = result.rows[0];
    
    const avgResponseTime = data.avg_response_time || 24; // Default 24 hours
    const avgResolutionTime = data.avg_resolution_time || 72; // Default 72 hours
    
    // Response time score (0-100)
    // 2 hours = 100 points, 48+ hours = 0 points
    const responseScore = Math.max(0, 100 - ((avgResponseTime - 2) / 46) * 100);
    
    // Resolution time score (0-100)
    // 24 hours = 100 points, 168+ hours = 0 points
    const resolutionScore = Math.max(0, 100 - ((avgResolutionTime - 24) / 144) * 100);
    
    // Communication rating (already 0-100)
    const communicationScore = data.communication_rating || 75;
    
    return (responseScore * 0.5) + (resolutionScore * 0.35) + (communicationScore * 0.15);
  }

  /**
   * Calculate Price Competitiveness Score (15% of total)
   * Components:
   * - Price Index (8%)
   * - Price Stability (5%)
   * - Discount Offered (2%)
   */
  private async calculatePriceScore(vendorId: string): Promise<number> {
    // Get pricing data for comparison
    const query = `
      SELECT 
        vph.price,
        vph.discount_pct,
        AVG(market.price) as market_avg_price
      FROM vendor_pricing_history vph
      LEFT JOIN (
        SELECT part_id, AVG(price) as price
        FROM vendor_pricing_history
        GROUP BY part_id
      ) market ON vph.part_id = market.part_id
      WHERE vph.vendor_id = $1 
        AND vph.effective_date >= CURRENT_DATE - INTERVAL '30 days'
        AND market.price IS NOT NULL
      GROUP BY vph.vendor_id, vph.price, vph.discount_pct
    `;
    
    const result = await this.db.query(query, [vendorId]);
    
    if (result.rows.length === 0) {
      return 75; // Default score if no pricing data
    }
    
    let totalPriceIndex = 0;
    let priceStabilityScore = 75; // Default
    let avgDiscountScore = 75; // Default
    
    // Calculate price index for each part
    for (const row of result.rows) {
      const vendorPrice = parseFloat(row.price);
      const marketPrice = parseFloat(row.market_avg_price);
      const discountPct = parseFloat(row.discount_pct) || 0;
      
      if (marketPrice > 0) {
        const priceIndex = ((vendorPrice - marketPrice) / marketPrice) * 100;
        // Price index: -50 to +50 range mapped to 0-100
        const normalizedIndex = Math.max(0, Math.min(100, 50 + priceIndex));
        totalPriceIndex += normalizedIndex;
      }
      
      // Discount score
      avgDiscountScore = Math.max(0, Math.min(100, discountPct * 2));
    }
    
    const avgPriceIndex = totalPriceIndex / result.rows.length;
    
    return (avgPriceIndex * 0.6) + (priceStabilityScore * 0.25) + (avgDiscountScore * 0.15);
  }

  /**
   * Calculate Growth & Volume Score (5% of total)
   * Components:
   * - Volume Growth (3%)
   * - Revenue Contribution (2%)
   */
  private async calculateGrowthScore(vendorId: string): Promise<number> {
    // Get current and previous year data
    const query = `
      SELECT 
        SUM(CASE WHEN DATE_TRUNC('year', order_date) = DATE_TRUNC('year', CURRENT_DATE) 
                 THEN order_value ELSE 0 END) as current_year_revenue,
        SUM(CASE WHEN DATE_TRUNC('year', order_date) = DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1 year' 
                 THEN order_value ELSE 0 END) as previous_year_revenue,
        COUNT(CASE WHEN DATE_TRUNC('year', order_date) = DATE_TRUNC('year', CURRENT_DATE) 
                   THEN 1 END) as current_year_orders,
        COUNT(CASE WHEN DATE_TRUNC('year', order_date) = DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1 year' 
                   THEN 1 END) as previous_year_orders
      FROM vendor_orders
      WHERE vendor_id = $1
    `;
    
    const result = await this.db.query(query, [vendorId]);
    const data = result.rows[0];
    
    const currentYearRevenue = parseFloat(data.current_year_revenue) || 0;
    const previousYearRevenue = parseFloat(data.previous_year_revenue) || 0;
    const currentYearOrders = parseInt(data.current_year_orders) || 0;
    const previousYearOrders = parseInt(data.previous_year_orders) || 0;
    
    // Volume growth score
    let volumeGrowthScore = 75; // Default
    if (previousYearOrders > 0) {
      const growthRate = ((currentYearOrders - previousYearOrders) / previousYearOrders) * 100;
      volumeGrowthScore = Math.max(0, Math.min(100, 50 + growthRate * 2));
    }
    
    // Revenue contribution score (placeholder - would need total revenue data)
    const revenueContributionScore = 75;
    
    return (volumeGrowthScore * 0.6) + (revenueContributionScore * 0.4);
  }

  /**
   * Determine vendor tier based on overall score
   */
  private determineTier(score: number): 'platinum' | 'gold' | 'silver' | 'bronze' {
    if (score >= 90) return 'platinum';
    if (score >= 80) return 'gold';
    if (score >= 70) return 'silver';
    return 'bronze';
  }

  /**
   * Calculate trend vs 30 days ago
   */
  private async calculateTrend(vendorId: string): Promise<'improving' | 'stable' | 'declining'> {
    try {
      // Get current score
      const currentScore = await this.calculateVendorScore(vendorId);
      if (!currentScore) return 'stable';
      
      // Get historical score from 30 days ago
      const historicalQuery = `
        SELECT overall_score
        FROM vendor_scorecards
        WHERE vendor_id = $1
          AND calculated_at <= CURRENT_DATE - INTERVAL '30 days'
        ORDER BY calculated_at DESC
        LIMIT 1
      `;
      
      const result = await this.db.query(historicalQuery, [vendorId]);
      
      if (result.rows.length === 0) {
        return 'stable'; // No historical data
      }
      
      const historicalScore = parseFloat(result.rows[0].overall_score);
      const scoreChange = currentScore.overall_score - historicalScore;
      
      if (scoreChange > 2) return 'improving';
      if (scoreChange < -2) return 'declining';
      return 'stable';
      
    } catch (error) {
      logger.error(`Failed to calculate trend for vendor ${vendorId}:`, error);
      return 'stable';
    }
  }

  /**
   * Store vendor scorecard in database
   */
  private async storeScorecard(vendorId: string, score: VendorScore): Promise<void> {
    const query = `
      INSERT INTO vendor_scorecards (
        vendor_id,
        overall_score,
        quality_score,
        reliability_score,
        responsiveness_score,
        price_score,
        growth_score,
        tier,
        trend,
        valid_until
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `;
    
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 1); // Valid for 24 hours
    
    await this.db.query(query, [
      vendorId,
      score.overall_score,
      score.quality_score,
      score.reliability_score,
      score.responsiveness_score,
      score.price_score,
      score.growth_score,
      score.tier,
      score.trend,
      validUntil
    ]);
  }

  /**
   * Get cached scorecard for a vendor
   */
  public async getCachedScorecard(vendorId: string): Promise<any> {
    try {
      // Check Redis cache first
      const cacheKey = `vendor_scorecard:${vendorId}`;
      const cached = await this.db.cacheGet(cacheKey);
      
      if (cached) {
        return JSON.parse(cached);
      }
      
      // Get from database
      const query = `
        SELECT * FROM vendor_scorecards
        WHERE vendor_id = $1
        ORDER BY calculated_at DESC
        LIMIT 1
      `;
      
      const result = await this.db.query(query, [vendorId]);
      
      if (result.rows.length > 0) {
        const scorecard = result.rows[0];
        const validUntil = new Date(scorecard.valid_until);
        
        // Check if scorecard is still valid (less than 24 hours old)
        if (validUntil > new Date()) {
          // Cache for remaining TTL
          const ttlSeconds = Math.floor((validUntil.getTime() - Date.now()) / 1000);
          await this.db.cacheSet(cacheKey, JSON.stringify(scorecard), ttlSeconds);
          
          return scorecard;
        }
      }
      
      // Calculate new scorecard if not available or expired
      const newScore = await this.calculateVendorScore(vendorId);
      if (newScore) {
        await this.storeScorecard(vendorId, newScore);
        return await this.getCachedScorecard(vendorId); // Recursive call to get cached version
      }
      
      return null;
      
    } catch (error) {
      logger.error(`Failed to get cached scorecard for vendor ${vendorId}:`, error);
      return null;
    }
  }

  /**
   * Batch recalculate scores for all vendors
   */
  public async batchRecalculateScores(): Promise<void> {
    logger.info('Starting batch score recalculation');
    
    try {
      // Delete expired scorecards
      await this.db.query(`
        DELETE FROM vendor_scorecards 
        WHERE valid_until < CURRENT_TIMESTAMP
      `);
      
      // Recalculate scores
      await this.calculateAllVendorScores();
      
      // Clear all scorecard caches
      await this.clearAllScorecardCaches();
      
      logger.info('Batch score recalculation completed');
      
    } catch (error) {
      logger.error('Failed to batch recalculate scores:', error);
      throw error;
    }
  }

  /**
   * Clear all vendor scorecard caches
   */
  private async clearAllScorecardCaches(): Promise<void> {
    try {
      const keys = await this.db.getRedisClient().keys('vendor_scorecard:*');
      if (keys.length > 0) {
        await this.db.getRedisClient().del(keys);
      }
    } catch (error) {
      logger.error('Failed to clear scorecard caches:', error);
    }
  }
}