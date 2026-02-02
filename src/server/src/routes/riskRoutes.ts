import express, { Request, Response } from 'express';
import { DatabaseService } from '../services/database';
import { RiskAssessmentService } from '../services/riskAssessment';
import { logger } from '../utils/logger';
import { ApiResponse } from '../../../shared/types';

const router = express.Router();

// Initialize services
const dbService = DatabaseService.getInstance();
const riskService = new RiskAssessmentService(dbService);

/**
 * GET /api/v1/risks/assessment
 * Get risk assessment for all vendors
 */
router.get('/assessment', async (req: Request, res: Response) => {
  try {
    const { risk_level, category } = req.query;

    const riskAssessments = await riskService.getAllVendorRiskAssessments(risk_level as string);
    
    // Filter by category if specified
    let filteredAssessments = riskAssessments;
    
    if (category) {
      // This would require a join with category data
      // For now, we'll just pass through
      filteredAssessments = riskAssessments.filter(assessment => 
        assessment.category === category
      );
    }
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: filteredAssessments
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching risk assessment:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch risk assessment'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/risks/assessment/:vendorId
 * Get risk assessment for a specific vendor
 */
router.get('/assessment/:vendorId', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;

    const riskAssessment = await riskService.getVendorRiskAssessment(vendorId);
    
    if (!riskAssessment) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'No risk assessment found for vendor'
      };
      return res.status(404).json(response);
    }

    const response: ApiResponse<any> = {
      success: true,
      data: riskAssessment
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor risk assessment:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor risk assessment'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/risks/supply-chain-health
 * Get overall supply chain health metrics
 */
router.get('/supply-chain-health', async (req: Request, res: Response) => {
  try {
    const healthData = await riskService.getSupplyChainHealth();
    
    const response: ApiResponse<any> = {
      success: true,
      data: healthData
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching supply chain health:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch supply chain health'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/risks/alerts
 * Get risk alerts for vendors
 */
router.get('/alerts', async (req: Request, res: Response) => {
  try {
    const { severity = 'high', limit = '50' } = req.query;

    // Define risk alert thresholds
    const riskThresholds = {
      critical: 80,
      high: 60,
      medium: 40,
      low: 20
    };

    const minScore = riskThresholds[severity as keyof typeof riskThresholds] || 60;

    const query = `
      SELECT 
        v.vendor_id,
        v.name as vendor_name,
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
        AND vrs.overall_risk_score >= $1
        AND v.status = 'active'
      ORDER BY vrs.overall_risk_score DESC
      LIMIT $2
    `;

    const result = await dbService.query(query, [minScore, parseInt(limit as string)]);
    
    // Transform into alerts format
    const alerts = result.rows.map((row: any) => {
      const riskLevel = row.risk_level;
      const alertType = determineAlertType(row);
      const thresholdValue = getThresholdValue(alertType, row);
      const currentValue = getCurrentValue(alertType, row);
      
      return {
        alert_id: `risk_${row.vendor_id}_${Date.now()}`,
        vendor_id: row.vendor_id,
        vendor_name: row.vendor_name,
        alert_type: alertType,
        severity: riskLevel,
        title: generateAlertTitle(alertType, riskLevel, row.vendor_name),
        description: generateAlertDescription(alertType, row),
        threshold_value: thresholdValue,
        current_value: currentValue,
        created_at: row.assessed_at,
        recommended_action: generateRecommendedAction(row)
      };
    });
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: alerts
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching risk alerts:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch risk alerts'
    };
    res.status(500).json(response);
  }
});

/**
 * POST /api/v1/risks/assess/:vendorId
 * Trigger risk assessment for a specific vendor
 */
router.post('/assess/:vendorId', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;

    const riskAssessment = await riskService.assessVendorRisk(vendorId);
    
    if (riskAssessment) {
      await riskService['storeRiskAssessment'](vendorId, riskAssessment);
      
      const response: ApiResponse<any> = {
        success: true,
        data: {
          vendor_id: vendorId,
          overall_risk_score: riskAssessment.overall_risk_score,
          risk_level: riskAssessment.risk_level,
          assessed_at: new Date()
        },
        message: 'Risk assessment completed successfully'
      };

      res.json(response);
    } else {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Failed to assess vendor risk'
      };
      res.status(500).json(response);
    }
    
  } catch (error) {
    logger.error('Error assessing vendor risk:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to assess vendor risk'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/risks/analytics
 * Get risk analytics and insights
 */
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    // Get risk distribution
    const riskDistributionQuery = `
      SELECT 
        CASE 
          WHEN overall_risk_score >= 80 THEN 'critical'
          WHEN overall_risk_score >= 60 THEN 'high'
          WHEN overall_risk_score >= 40 THEN 'medium'
          ELSE 'low'
        END as risk_level,
        COUNT(*) as vendor_count,
        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
      FROM (
        SELECT 
          vendor_id,
          overall_risk_score,
          ROW_NUMBER() OVER (PARTITION BY vendor_id ORDER BY assessed_at DESC) as rn
        FROM vendor_risk_scores
        WHERE assessed_at >= CURRENT_DATE - INTERVAL '7 days'
      ) latest_risks
      JOIN vendors v ON latest_risks.vendor_id = v.vendor_id
      WHERE latest_risks.rn = 1 AND v.status = 'active'
      GROUP BY 
        CASE 
          WHEN overall_risk_score >= 80 THEN 'critical'
          WHEN overall_risk_score >= 60 THEN 'high'
          WHEN overall_risk_score >= 40 THEN 'medium'
          ELSE 'low'
        END
      ORDER BY vendor_count DESC
    `;

    const distributionResult = await dbService.query(riskDistributionQuery);

    // Get risk factor analysis
    const riskFactorsQuery = `
      SELECT 
        AVG(concentration_risk) as avg_concentration_risk,
        AVG(quality_risk) as avg_quality_risk,
        AVG(delivery_risk) as avg_delivery_risk,
        AVG(financial_risk) as avg_financial_risk,
        AVG(geopolitical_risk) as avg_geopolitical_risk
      FROM (
        SELECT 
          concentration_risk,
          quality_risk,
          delivery_risk,
          financial_risk,
          geopolitical_risk,
          ROW_NUMBER() OVER (PARTITION BY vendor_id ORDER BY assessed_at DESC) as rn
        FROM vendor_risk_scores
        WHERE assessed_at >= CURRENT_DATE - INTERVAL '7 days'
      ) latest_risks
      WHERE rn = 1
    `;

    const factorsResult = await dbService.query(riskFactorsQuery);

    // Get high-risk vendors for monitoring
    const highRiskVendorsQuery = `
      SELECT 
        v.name,
        vrs.overall_risk_score,
        vrs.risk_factors,
        vrs.recommendations
      FROM vendors v
      JOIN vendor_risk_scores vrs ON v.vendor_id = vrs.vendor_id
      WHERE vrs.assessed_at = (
        SELECT MAX(assessed_at) 
        FROM vendor_risk_scores vrs2 
        WHERE vrs2.vendor_id = v.vendor_id
      )
        AND vrs.overall_risk_score >= 60
        AND v.status = 'active'
      ORDER BY vrs.overall_risk_score DESC
      LIMIT 10
    `;

    const highRiskResult = await dbService.query(highRiskVendorsQuery);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        risk_distribution: distributionResult.rows,
        risk_factors_analysis: factorsResult.rows[0],
        high_risk_vendors: highRiskResult.rows,
        total_vendors: distributionResult.rows.reduce((sum: number, row: any) => sum + parseInt(row.vendor_count), 0)
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching risk analytics:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch risk analytics'
    };
    res.status(500).json(response);
  }
});

// Helper functions
function determineAlertType(row: any): 'quality' | 'delivery' | 'pricing' | 'availability' | 'financial' {
  const risks = {
    quality: row.quality_risk,
    delivery: row.delivery_risk,
    financial: row.financial_risk,
    concentration: row.concentration_risk,
    geopolitical: row.geopolitical_risk
  };

  // Find the highest risk factor
  const maxRisk = Math.max(...Object.values(risks));
  
  if (risks.quality === maxRisk) return 'quality';
  if (risks.delivery === maxRisk) return 'delivery';
  if (risks.financial === maxRisk) return 'financial';
  if (risks.concentration === maxRisk) return 'availability';
  return 'availability';
}

function getThresholdValue(alertType: string, row: any): number {
  const thresholds = {
    quality: 60,
    delivery: 60,
    pricing: 70,
    availability: 50,
    financial: 60
  };
  
  return thresholds[alertType as keyof typeof thresholds] || 60;
}

function getCurrentValue(alertType: string, row: any): number {
  const riskMap = {
    quality: row.quality_risk,
    delivery: row.delivery_risk,
    pricing: row.overall_risk_score,
    availability: row.concentration_risk,
    financial: row.financial_risk
  };
  
  return Math.round(riskMap[alertType as keyof typeof riskMap] || row.overall_risk_score);
}

function generateAlertTitle(alertType: string, severity: string, vendorName: string): string {
  const titles = {
    quality: `Quality Issues - ${vendorName}`,
    delivery: `Delivery Problems - ${vendorName}`,
    pricing: `Price Risk - ${vendorName}`,
    availability: `Supply Risk - ${vendorName}`,
    financial: `Financial Risk - ${vendorName}`
  };
  
  return titles[alertType as keyof typeof titles] || `Risk Alert - ${vendorName}`;
}

function generateAlertDescription(alertType: string, row: any): string {
  const descriptions = {
    quality: `Quality risk score of ${Math.round(row.quality_risk)}%. ${row.risk_factors?.find((f: string) => f.includes('quality')) || 'Quality concerns identified.'}`,
    delivery: `Delivery risk score of ${Math.round(row.delivery_risk)}%. ${row.risk_factors?.find((f: string) => f.includes('delivery')) || 'Delivery reliability issues detected.'}`,
    pricing: `Overall risk score of ${Math.round(row.overall_risk_score)}% indicates potential supply chain disruptions.`,
    availability: `Concentration risk score of ${Math.round(row.concentration_risk)}%. ${row.risk_factors?.find((f: string) => f.includes('concentration')) || 'High vendor concentration detected.'}`,
    financial: `Financial risk score of ${Math.round(row.financial_risk)}%. ${row.risk_factors?.find((f: string) => f.includes('financial')) || 'Financial stability concerns identified.'}`
  };
  
  return descriptions[alertType as keyof typeof descriptions] || 'Risk assessment indicates potential issues.';
}

function generateRecommendedAction(row: any): string {
  if (row.recommendations && row.recommendations.length > 0) {
    return row.recommendations[0];
  }
  
  return 'Review vendor performance and consider alternative suppliers.';
}

export { router as riskRoutes };