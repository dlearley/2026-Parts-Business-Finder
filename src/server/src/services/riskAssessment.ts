import { DatabaseService } from './database';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export interface RiskFactors {
  concentration_risk: number;
  quality_risk: number;
  delivery_risk: number;
  financial_risk: number;
  geopolitical_risk: number;
}

export interface VendorRisk {
  overall_risk_score: number;
  risk_factors: RiskFactors;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  recommendations: string[];
  risk_factors_list: string[];
}

export class RiskAssessmentService {
  private db: DatabaseService;

  constructor(db: DatabaseService) {
    this.db = db;
  }

  public async initialize(): Promise<void> {
    logger.info('Initializing Risk Assessment Service');
    
    // Assess risks for all active vendors
    await this.assessAllVendorRisks();
    
    logger.info('Risk Assessment Service initialized');
  }

  /**
   * Assess risk for all active vendors
   */
  public async assessAllVendorRisks(): Promise<void> {
    try {
      logger.info('Starting batch risk assessment for all vendors');
      
      // Get all active vendors
      const vendorsQuery = `
        SELECT vendor_id, name, country FROM vendors WHERE status = 'active'
      `;
      const vendors = await this.db.query(vendorsQuery);
      
      const results = [];
      
      for (const vendor of vendors.rows) {
        try {
          const risk = await this.assessVendorRisk(vendor.vendor_id);
          
          if (risk) {
            // Store risk assessment
            await this.storeRiskAssessment(vendor.vendor_id, risk);
            results.push({
              vendor_id: vendor.vendor_id,
              vendor_name: vendor.name,
              risk_score: risk.overall_risk_score,
              risk_level: risk.risk_level
            });
          }
        } catch (error) {
          logger.error(`Failed to assess risk for vendor ${vendor.vendor_id}:`, error);
        }
      }
      
      logger.info(`Batch risk assessment completed. Processed ${results.length} vendors.`);
      return results;
      
    } catch (error) {
      logger.error('Failed to assess vendor risks:', error);
      throw error;
    }
  }

  /**
   * Assess risk for a specific vendor
   */
  public async assessVendorRisk(vendorId: string): Promise<VendorRisk | null> {
    try {
      // Calculate individual risk factors
      const concentrationRisk = await this.calculateConcentrationRisk(vendorId);
      const qualityRisk = await this.calculateQualityRisk(vendorId);
      const deliveryRisk = await this.calculateDeliveryRisk(vendorId);
      const financialRisk = await this.calculateFinancialRisk(vendorId);
      const geopoliticalRisk = await this.calculateGeopoliticalRisk(vendorId);

      // Calculate weighted overall risk score
      const overallRiskScore = (
        concentrationRisk * 0.25 +
        qualityRisk * 0.25 +
        deliveryRisk * 0.25 +
        financialRisk * 0.15 +
        geopoliticalRisk * 0.10
      );

      // Determine risk level
      const riskLevel = this.determineRiskLevel(overallRiskScore);
      
      // Generate risk factors and recommendations
      const riskFactorsList = this.identifyRiskFactors({
        concentration_risk: concentrationRisk,
        quality_risk: qualityRisk,
        delivery_risk: deliveryRisk,
        financial_risk: financialRisk,
        geopolitical_risk: geopoliticalRisk
      });
      
      const recommendations = this.generateRecommendations(
        overallRiskScore,
        riskLevel,
        riskFactorsList
      );

      return {
        overall_risk_score: Math.round(overallRiskScore * 100) / 100,
        risk_factors: {
          concentration_risk: Math.round(concentrationRisk * 100) / 100,
          quality_risk: Math.round(qualityRisk * 100) / 100,
          delivery_risk: Math.round(deliveryRisk * 100) / 100,
          financial_risk: Math.round(financialRisk * 100) / 100,
          geopolitical_risk: Math.round(geopoliticalRisk * 100) / 100
        },
        risk_level: riskLevel,
        recommendations,
        risk_factors_list: riskFactorsList
      };

    } catch (error) {
      logger.error(`Failed to assess risk for vendor ${vendorId}:`, error);
      return null;
    }
  }

  /**
   * Calculate concentration risk (how much we rely on this vendor)
   */
  private async calculateConcentrationRisk(vendorId: string): Promise<number> {
    try {
      // Get vendor's revenue share
      const query = `
        SELECT 
          SUM(CASE WHEN vendor_id = $1 THEN revenue ELSE 0 END) as vendor_revenue,
          SUM(revenue) as total_revenue
        FROM vendor_performance_daily
        WHERE date >= CURRENT_DATE - INTERVAL '90 days'
      `;
      
      const result = await this.db.query(query, [vendorId]);
      const data = result.rows[0];
      
      const vendorRevenue = parseFloat(data.vendor_revenue) || 0;
      const totalRevenue = parseFloat(data.total_revenue) || 1; // Avoid division by zero
      
      const concentrationRatio = vendorRevenue / totalRevenue;
      
      // Higher concentration = higher risk
      // < 10% = 0 risk, > 40% = 100 risk
      const concentrationRisk = Math.min(100, (concentrationRatio - 0.1) / 0.3 * 100);
      
      return Math.max(0, concentrationRisk);
      
    } catch (error) {
      logger.error(`Failed to calculate concentration risk for vendor ${vendorId}:`, error);
      return 50; // Default medium risk
    }
  }

  /**
   * Calculate quality risk based on defect rates and quality issues
   */
  private async calculateQualityRisk(vendorId: string): Promise<number> {
    try {
      const query = `
        SELECT 
          AVG(defect_rate_pct) as avg_defect_rate,
          AVG(return_rate_pct) as avg_return_rate,
          COUNT(CASE WHEN issue_type = 'quality' AND status IN ('open', 'in_progress') 
                     THEN 1 END) as open_quality_issues
        FROM vendor_performance_daily vpd
        LEFT JOIN vendor_issues vi ON vpd.vendor_id = vi.vendor_id
        WHERE vpd.vendor_id = $1 
          AND vpd.date >= CURRENT_DATE - INTERVAL '30 days'
      `;
      
      const result = await this.db.query(query, [vendorId]);
      const data = result.rows[0];
      
      const avgDefectRate = parseFloat(data.avg_defect_rate) || 0;
      const avgReturnRate = parseFloat(data.avg_return_rate) || 0;
      const openQualityIssues = parseInt(data.open_quality_issues) || 0;
      
      // Calculate quality risk score
      // Base risk from defect rate
      let qualityRisk = Math.min(100, avgDefectRate * 5); // 20% defect rate = 100 risk
      
      // Add risk from return rate
      qualityRisk += Math.min(50, avgReturnRate * 10); // 5% return rate = 50 additional risk
      
      // Add risk from open issues
      qualityRisk += Math.min(30, openQualityIssues * 10); // Each open issue adds 10 risk
      
      return Math.min(100, qualityRisk);
      
    } catch (error) {
      logger.error(`Failed to calculate quality risk for vendor ${vendorId}:`, error);
      return 50; // Default medium risk
    }
  }

  /**
   * Calculate delivery risk based on on-time delivery and lead times
   */
  private async calculateDeliveryRisk(vendorId: string): Promise<number> {
    try {
      const query = `
        SELECT 
          AVG(on_time_delivery_pct) as avg_on_time,
          AVG(average_lead_time_days) as avg_lead_time,
          STDDEV(average_lead_time_days) as lead_time_stddev,
          COUNT(CASE WHEN actual_delivery_date > promised_delivery_date 
                     THEN 1 END) as late_deliveries,
          COUNT(*) as total_deliveries
        FROM vendor_performance_daily vpd
        LEFT JOIN vendor_orders vo ON vpd.vendor_id = vo.vendor_id
        WHERE vpd.vendor_id = $1 
          AND vpd.date >= CURRENT_DATE - INTERVAL '90 days'
      `;
      
      const result = await this.db.query(query, [vendorId]);
      const data = result.rows[0];
      
      const avgOnTime = parseFloat(data.avg_on_time) || 0;
      const avgLeadTime = parseFloat(data.avg_lead_time) || 14;
      const leadTimeStddev = parseFloat(data.lead_time_stddev) || 0;
      const lateDeliveries = parseInt(data.late_deliveries) || 0;
      const totalDeliveries = parseInt(data.total_deliveries) || 1;
      
      // Calculate delivery risk score
      
      // Risk from on-time delivery percentage
      // 100% on-time = 0 risk, 70% on-time = 100 risk
      let deliveryRisk = Math.max(0, (100 - avgOnTime) / 30 * 100);
      
      // Risk from lead time (longer = higher risk)
      // 7 days = 0 risk, 30+ days = 50 risk
      deliveryRisk += Math.max(0, Math.min(50, (avgLeadTime - 7) / 23 * 50));
      
      // Risk from lead time variability
      deliveryRisk += Math.min(30, leadTimeStddev * 5);
      
      // Risk from late deliveries ratio
      const lateDeliveryRatio = lateDeliveries / totalDeliveries;
      deliveryRisk += Math.min(40, lateDeliveryRatio * 100);
      
      return Math.min(100, deliveryRisk);
      
    } catch (error) {
      logger.error(`Failed to calculate delivery risk for vendor ${vendorId}:`, error);
      return 50; // Default medium risk
    }
  }

  /**
   * Calculate financial risk based on payment history and contract terms
   */
  private async calculateFinancialRisk(vendorId: string): Promise<number> {
    try {
      const query = `
        SELECT 
          COUNT(CASE WHEN status = 'terminated' THEN 1 END) as terminated_contracts,
          COUNT(*) as total_contracts,
          AVG(CASE WHEN payment_terms LIKE '%net%' 
                   THEN CAST(SUBSTRING(payment_terms FROM 4) AS INTEGER) 
                   ELSE 30 END) as avg_payment_days,
          COUNT(CASE WHEN end_date < CURRENT_DATE AND status = 'active' 
                     THEN 1 END) as expired_active_contracts
        FROM vendor_contracts
        WHERE vendor_id = $1
      `;
      
      const result = await this.db.query(query, [vendorId]);
      const data = result.rows[0];
      
      const terminatedContracts = parseInt(data.terminated_contracts) || 0;
      const totalContracts = parseInt(data.total_contracts) || 1;
      const avgPaymentDays = parseFloat(data.avg_payment_days) || 30;
      const expiredActiveContracts = parseInt(data.expired_active_contracts) || 0;
      
      // Calculate financial risk score
      
      let financialRisk = 0;
      
      // Risk from contract terminations
      const terminationRate = terminatedContracts / totalContracts;
      financialRisk += terminationRate * 40;
      
      // Risk from long payment terms (vendor may be financially weak)
      if (avgPaymentDays > 60) {
        financialRisk += 30;
      } else if (avgPaymentDays > 45) {
        financialRisk += 15;
      }
      
      // Risk from expired contracts still active
      financialRisk += expiredActiveContracts * 20;
      
      return Math.min(100, financialRisk);
      
    } catch (error) {
      logger.error(`Failed to calculate financial risk for vendor ${vendorId}:`, error);
      return 50; // Default medium risk
    }
  }

  /**
   * Calculate geopolitical risk based on vendor location and external factors
   */
  private async calculateGeopoliticalRisk(vendorId: string): Promise<number> {
    try {
      const query = `
        SELECT country FROM vendors WHERE vendor_id = $1
      `;
      
      const result = await this.db.query(query, [vendorId]);
      const data = result.rows[0];
      
      if (!data || !data.country) {
        return 50; // Default medium risk if location unknown
      }
      
      const country = data.country.toLowerCase();
      
      // Define risk levels by country/region
      const highRiskCountries = [
        'north korea', 'iran', 'syria', 'afghanistan', 'somalia', 'libya'
      ];
      
      const mediumRiskCountries = [
        'china', 'russia', 'venezuela', 'cuba', 'myanmar', 'belarus'
      ];
      
      const mediumRiskRegions = [
        'middle east', 'africa', 'some european countries'
      ];
      
      // Check for high-risk countries
      if (highRiskCountries.some(riskCountry => country.includes(riskCountry))) {
        return 90; // Very high risk
      }
      
      // Check for medium-risk countries
      if (mediumRiskCountries.some(riskCountry => country.includes(riskCountry))) {
        return 60; // Medium risk
      }
      
      // Default risk based on general region (simplified)
      if (country.includes('china') || country.includes('asia')) {
        return 40; // Slightly elevated risk
      }
      
      if (country.includes('europe') || country.includes('usa') || country.includes('canada')) {
        return 20; // Low risk
      }
      
      return 30; // Default low-medium risk
      
    } catch (error) {
      logger.error(`Failed to calculate geopolitical risk for vendor ${vendorId}:`, error);
      return 40; // Default medium risk
    }
  }

  /**
   * Determine risk level based on overall risk score
   */
  private determineRiskLevel(riskScore: number): 'low' | 'medium' | 'high' | 'critical' {
    if (riskScore >= 80) return 'critical';
    if (riskScore >= 60) return 'high';
    if (riskScore >= 40) return 'medium';
    return 'low';
  }

  /**
   * Identify specific risk factors based on risk scores
   */
  private identifyRiskFactors(riskFactors: RiskFactors): string[] {
    const riskFactorsList: string[] = [];
    
    if (riskFactors.concentration_risk > 60) {
      riskFactorsList.push('High vendor concentration');
    } else if (riskFactors.concentration_risk > 40) {
      riskFactorsList.push('Medium vendor concentration');
    }
    
    if (riskFactors.quality_risk > 60) {
      riskFactorsList.push('Poor quality performance');
    } else if (riskFactors.quality_risk > 40) {
      riskFactorsList.push('Quality concerns');
    }
    
    if (riskFactors.delivery_risk > 60) {
      riskFactorsList.push('Unreliable delivery');
    } else if (riskFactors.delivery_risk > 40) {
      riskFactorsList.push('Delivery delays');
    }
    
    if (riskFactors.financial_risk > 60) {
      riskFactorsList.push('Financial instability');
    } else if (riskFactors.financial_risk > 40) {
      riskFactorsList.push('Contract management issues');
    }
    
    if (riskFactors.geopolitical_risk > 60) {
      riskFactorsList.push('High geopolitical risk');
    } else if (riskFactors.geopolitical_risk > 40) {
      riskFactorsList.push('Geopolitical concerns');
    }
    
    return riskFactorsList;
  }

  /**
   * Generate recommendations based on risk assessment
   */
  private generateRecommendations(
    overallRiskScore: number, 
    riskLevel: string, 
    riskFactors: string[]
  ): string[] {
    const recommendations: string[] = [];
    
    // Overall risk recommendations
    if (overallRiskScore >= 80) {
      recommendations.push('URGENT: Review and potentially replace this vendor');
      recommendations.push('Develop contingency plans immediately');
    } else if (overallRiskScore >= 60) {
      recommendations.push('Conduct detailed risk assessment');
      recommendations.push('Identify backup suppliers');
    } else if (overallRiskScore >= 40) {
      recommendations.push('Monitor vendor performance closely');
      recommendations.push('Consider diversification');
    }
    
    // Specific risk factor recommendations
    if (riskFactors.some(factor => factor.includes('concentration'))) {
      recommendations.push('Reduce dependency by finding alternative suppliers');
      recommendations.push('Negotiate volume commitments to reduce risk');
    }
    
    if (riskFactors.some(factor => factor.includes('quality'))) {
      recommendations.push('Implement enhanced quality control measures');
      recommendations.push('Request quality improvement plan from vendor');
    }
    
    if (riskFactors.some(factor => factor.includes('delivery'))) {
      recommendations.push('Implement stricter delivery SLAs');
      recommendations.push('Consider buffer stock for critical items');
    }
    
    if (riskFactors.some(factor => factor.includes('financial'))) {
      recommendations.push('Review payment terms and credit terms');
      recommendations.push('Consider requiring vendor financial guarantees');
    }
    
    if (riskFactors.some(factor => factor.includes('geopolitical'))) {
      recommendations.push('Develop geographic diversification strategy');
      recommendations.push('Monitor geopolitical developments');
    }
    
    return recommendations;
  }

  /**
   * Store risk assessment in database
   */
  private async storeRiskAssessment(vendorId: string, risk: VendorRisk): Promise<void> {
    const query = `
      INSERT INTO vendor_risk_scores (
        vendor_id,
        overall_risk_score,
        concentration_risk,
        quality_risk,
        delivery_risk,
        financial_risk,
        geopolitical_risk,
        risk_factors,
        recommendations
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;
    
    await this.db.query(query, [
      vendorId,
      risk.overall_risk_score,
      risk.risk_factors.concentration_risk,
      risk.risk_factors.quality_risk,
      risk.risk_factors.delivery_risk,
      risk.risk_factors.financial_risk,
      risk.risk_factors.geopolitical_risk,
      risk.risk_factors_list,
      risk.recommendations
    ]);
  }

  /**
   * Get risk assessment for a vendor
   */
  public async getVendorRiskAssessment(vendorId: string): Promise<any> {
    try {
      const query = `
        SELECT 
          overall_risk_score,
          concentration_risk,
          quality_risk,
          delivery_risk,
          financial_risk,
          geopolitical_risk,
          risk_factors,
          recommendations,
          assessed_at
        FROM vendor_risk_scores
        WHERE vendor_id = $1
        ORDER BY assessed_at DESC
        LIMIT 1
      `;
      
      const result = await this.db.query(query, [vendorId]);
      return result.rows[0] || null;
      
    } catch (error) {
      logger.error(`Failed to get risk assessment for vendor ${vendorId}:`, error);
      return null;
    }
  }

  /**
   * Get all vendors with risk assessments
   */
  public async getAllVendorRiskAssessments(riskLevel?: string): Promise<any[]> {
    try {
      let query = `
        SELECT 
          v.vendor_id,
          v.name,
          vrs.overall_risk_score,
          vrs.concentration_risk,
          vrs.quality_risk,
          vrs.delivery_risk,
          vrs.financial_risk,
          vrs.geopolitical_risk,
          vrs.risk_factors,
          vrs.recommendations,
          vrs.assessed_at,
          CASE 
            WHEN vrs.overall_risk_score >= 80 THEN 'critical'
            WHEN vrs.overall_risk_score >= 60 THEN 'high'
            WHEN vrs.overall_risk_score >= 40 THEN 'medium'
            ELSE 'low'
          END as risk_level
        FROM vendors v
        JOIN vendor_risk_scores vrs ON v.vendor_id = vrs.vendor_id
        WHERE vrs.assessed_at = (
          SELECT MAX(assessed_at) 
          FROM vendor_risk_scores vrs2 
          WHERE vrs2.vendor_id = v.vendor_id
        )
        AND v.status = 'active'
      `;
      
      const params: any[] = [];
      
      if (riskLevel) {
        query += ` AND CASE 
            WHEN vrs.overall_risk_score >= 80 THEN 'critical'
            WHEN vrs.overall_risk_score >= 60 THEN 'high'
            WHEN vrs.overall_risk_score >= 40 THEN 'medium'
            ELSE 'low'
          END = $1`;
        params.push(riskLevel);
      }
      
      query += ` ORDER BY vrs.overall_risk_score DESC`;
      
      const result = await this.db.query(query, params);
      return result.rows;
      
    } catch (error) {
      logger.error('Failed to get vendor risk assessments:', error);
      return [];
    }
  }

  /**
   * Get supply chain health metrics
   */
  public async getSupplyChainHealth(): Promise<any> {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_vendors,
          COUNT(CASE WHEN risk_score >= 80 THEN 1 END) as critical_risk_vendors,
          COUNT(CASE WHEN risk_score >= 60 AND risk_score < 80 THEN 1 END) as high_risk_vendors,
          COUNT(CASE WHEN risk_score >= 40 AND risk_score < 60 THEN 1 END) as medium_risk_vendors,
          COUNT(CASE WHEN risk_score < 40 THEN 1 END) as low_risk_vendors,
          AVG(risk_score) as avg_risk_score
        FROM (
          SELECT 
            v.vendor_id,
            MAX(vrs.overall_risk_score) as risk_score
          FROM vendors v
          JOIN vendor_risk_scores vrs ON v.vendor_id = vrs.vendor_id
          WHERE v.status = 'active'
            AND vrs.assessed_at >= CURRENT_DATE - INTERVAL '7 days'
          GROUP BY v.vendor_id
        ) vendor_risks
      `;
      
      const result = await this.db.query(query);
      return result.rows[0];
      
    } catch (error) {
      logger.error('Failed to get supply chain health:', error);
      return null;
    }
  }
}