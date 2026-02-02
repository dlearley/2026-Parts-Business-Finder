import express, { Request, Response } from 'express';
import { DatabaseService } from '../services/database';
import { logger } from '../utils/logger';
import { ApiResponse, SpendAnalysis, LeadTimeAnalysis, PriceBenchmark, SupplyChainHealth, CategoryAnalysis } from '../../../shared/types';

const router = express.Router();

// Initialize services
const dbService = DatabaseService.getInstance();

/**
 * GET /api/v1/analytics/spend
 * Get spend analysis by vendor/category
 */
router.get('/spend', async (req: Request, res: Response) => {
  try {
    const { 
      date_range = '365', 
      group_by = 'vendor' 
    } = req.query;

    let query = '';
    const params: any[] = [];
    
    if (group_by === 'vendor') {
      query = `
        SELECT 
          v.vendor_id,
          v.name as vendor_name,
          COALESCE(SUM(vpd.revenue), 0) as total_spend,
          COUNT(DISTINCT vpd.date) as performance_days,
          COUNT(*) as order_count,
          COALESCE(AVG(vpd.revenue), 0) as avg_order_value,
          COALESCE(SUM(CASE WHEN vpd.date >= DATE_TRUNC('year', CURRENT_DATE) 
                           THEN vpd.revenue ELSE 0 END), 0) as ytd_spend,
          COALESCE(SUM(CASE WHEN vpd.date >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1 year'
                           AND vpd.date < DATE_TRUNC('year', CURRENT_DATE)
                           THEN vpd.revenue ELSE 0 END), 0) as previous_year_spend
        FROM vendors v
        LEFT JOIN vendor_performance_daily vpd ON v.vendor_id = vpd.vendor_id
          AND vpd.date >= CURRENT_DATE - INTERVAL '${date_range} days'
        WHERE v.status = 'active'
        GROUP BY v.vendor_id, v.name
        ORDER BY total_spend DESC
        LIMIT 100
      `;
    } else if (group_by === 'category') {
      query = `
        SELECT 
          COALESCE(vph.category, 'Unknown') as category,
          COUNT(DISTINCT vph.vendor_id) as vendor_count,
          COALESCE(SUM(vph.price), 0) as total_spend,
          COUNT(*) as price_entries,
          COALESCE(AVG(vph.price), 0) as avg_price,
          COALESCE(COUNT(DISTINCT vph.part_id), 0) as part_count
        FROM vendor_pricing_history vph
        JOIN vendors v ON vph.vendor_id = v.vendor_id
        WHERE v.status = 'active'
          AND vph.effective_date >= CURRENT_DATE - INTERVAL '${date_range} days'
        GROUP BY vph.category
        ORDER BY total_spend DESC
      `;
    }

    const result = await dbService.query(query, params);
    
    // Calculate year-over-year changes
    const spendAnalysis = result.rows.map((row: any) => {
      const currentSpend = parseFloat(row.total_spend);
      const ytdSpend = parseFloat(row.ytd_spend);
      const previousYearSpend = parseFloat(row.previous_year_spend || '0');
      
      let yoyChangePct = 0;
      if (previousYearSpend > 0) {
        yoyChangePct = ((ytdSpend - previousYearSpend) / previousYearSpend) * 100;
      }
      
      return {
        ...row,
        total_spend: currentSpend,
        ytd_spend: ytdSpend,
        yoy_change_pct: Math.round(yoyChangePct * 100) / 100
      };
    });
    
    const response: ApiResponse<SpendAnalysis[]> = {
      success: true,
      data: spendAnalysis
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching spend analysis:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch spend analysis'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/analytics/lead-times
 * Get lead time analytics
 */
router.get('/lead-times', async (req: Request, res: Response) => {
  try {
    const { vendor_id, category } = req.query;

    let query = `
      SELECT 
        v.vendor_id,
        v.name as vendor_name,
        AVG(vpd.average_lead_time_days) as avg_lead_time,
        MIN(vpd.average_lead_time_days) as min_lead_time,
        MAX(vpd.average_lead_time_days) as max_lead_time,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY vpd.average_lead_time_days) as median_lead_time,
        STDDEV(vpd.average_lead_time_days) as std_dev_lead_time,
        COUNT(*) as data_points
      FROM vendors v
      JOIN vendor_performance_daily vpd ON v.vendor_id = vpd.vendor_id
      WHERE v.status = 'active'
        AND vpd.date >= CURRENT_DATE - INTERVAL '90 days'
        AND vpd.average_lead_time_days IS NOT NULL
    `;

    const params: any[] = [];

    if (vendor_id) {
      query += ` AND v.vendor_id = $${params.length + 1}`;
      params.push(vendor_id);
    }

    query += `
      GROUP BY v.vendor_id, v.name
      HAVING COUNT(*) >= 5 -- At least 5 data points
      ORDER BY avg_lead_time ASC
    `;

    const result = await dbService.query(query, params);
    
    // Calculate trend for each vendor
    const leadTimeAnalysis: LeadTimeAnalysis[] = await Promise.all(
      result.rows.map(async (row: any) => {
        const currentAvg = parseFloat(row.avg_lead_time);
        
        // Get 30-day ago average for trend calculation
        const trendQuery = `
          SELECT AVG(average_lead_time_days) as historical_avg
          FROM vendor_performance_daily
          WHERE vendor_id = $1 
            AND date >= CURRENT_DATE - INTERVAL '120 days'
            AND date < CURRENT_DATE - INTERVAL '90 days'
        `;
        
        const trendResult = await dbService.query(trendQuery, [row.vendor_id]);
        const historicalAvg = parseFloat(trendResult.rows[0]?.historical_avg || currentAvg);
        
        let trend: 'improving' | 'stable' | 'declining' = 'stable';
        if (historicalAvg > 0) {
          const changePercent = ((currentAvg - historicalAvg) / historicalAvg) * 100;
          if (changePercent > 5) trend = 'declining'; // Longer lead times
          else if (changePercent < -5) trend = 'improving'; // Shorter lead times
        }
        
        return {
          vendor_id: row.vendor_id,
          vendor_name: row.vendor_name,
          avg_lead_time: Math.round(currentAvg * 100) / 100,
          min_lead_time: Math.round(parseFloat(row.min_lead_time) * 100) / 100,
          max_lead_time: Math.round(parseFloat(row.max_lead_time) * 100) / 100,
          median_lead_time: Math.round(parseFloat(row.median_lead_time) * 100) / 100,
          std_dev_lead_time: Math.round(parseFloat(row.std_dev_lead_time || '0') * 100) / 100,
          trend
        };
      })
    );
    
    const response: ApiResponse<LeadTimeAnalysis[]> = {
      success: true,
      data: leadTimeAnalysis
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching lead time analysis:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch lead time analysis'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/analytics/price-benchmarking
 * Get price benchmark data
 */
router.get('/price-benchmarking', async (req: Request, res: Response) => {
  try {
    const { category, part_ids } = req.query;

    let query = `
      SELECT 
        vph.part_id,
        vph.part_name,
        vph.category,
        vph.vendor_id,
        v.name as vendor_name,
        vph.price,
        vph.discount_pct,
        vph.effective_date,
        -- Calculate market average for this part
        AVG(market_prices.price) OVER (PARTITION BY vph.part_id) as market_avg_price,
        -- Calculate price volatility (standard deviation)
        STDDEV(vph.price) OVER (PARTITION BY vph.part_id) as price_volatility
      FROM vendor_pricing_history vph
      JOIN vendors v ON vph.vendor_id = v.vendor_id
      LEFT JOIN (
        SELECT part_id, price, effective_date
        FROM vendor_pricing_history
        WHERE effective_date >= CURRENT_DATE - INTERVAL '30 days'
      ) market_prices ON vph.part_id = market_prices.part_id
      WHERE v.status = 'active'
        AND vph.effective_date >= CURRENT_DATE - INTERVAL '30 days'
    `;

    const params: any[] = [];

    if (category) {
      query += ` AND vph.category = $${params.length + 1}`;
      params.push(category);
    }

    if (part_ids) {
      const partArray = (part_ids as string).split(',');
      query += ` AND vph.part_id = ANY($${params.length + 1})`;
      params.push(partArray);
    }

    query += ` ORDER BY vph.part_id, vph.price ASC`;

    const result = await dbService.query(query, params);
    
    // Process results into price benchmarks
    const priceBenchmarks: PriceBenchmark[] = [];
    
    // Group by part_id
    const partsMap = new Map();
    
    result.rows.forEach((row: any) => {
      const partId = row.part_id;
      
      if (!partsMap.has(partId)) {
        partsMap.set(partId, {
          part_id: row.part_id,
          part_name: row.part_name,
          category: row.category,
          market_avg_price: parseFloat(row.market_avg_price) || 0,
          price_volatility: parseFloat(row.price_volatility) || 0,
          vendor_prices: []
        });
      }
      
      const partData = partsMap.get(partId);
      partData.vendor_prices.push({
        vendor_id: row.vendor_id,
        vendor_name: row.vendor_name,
        price: parseFloat(row.price),
        discount_pct: parseFloat(row.discount_pct) || 0
      });
    });
    
    // Calculate price indices
    partsMap.forEach((partData: any) => {
      if (partData.market_avg_price > 0) {
        // Calculate price index (-50 to +50 range)
        const avgVendorPrice = partData.vendor_prices.reduce((sum: number, vp: any) => sum + vp.price, 0) / partData.vendor_prices.length;
        const priceIndex = ((avgVendorPrice - partData.market_avg_price) / partData.market_avg_price) * 100;
        partData.price_index = Math.max(-50, Math.min(50, Math.round(priceIndex * 100) / 100));
      } else {
        partData.price_index = 0;
      }
      
      priceBenchmarks.push(partData);
    });
    
    const response: ApiResponse<PriceBenchmark[]> = {
      success: true,
      data: priceBenchmarks
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching price benchmarking:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch price benchmarking'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/analytics/supply-chain-health
 * Get supply chain health score
 */
router.get('/supply-chain-health', async (req: Request, res: Response) => {
  try {
    // Calculate overall supply chain health metrics
    const healthQuery = `
      SELECT 
        -- Count vendors by risk level
        COUNT(CASE WHEN latest_risk.overall_risk_score < 40 THEN 1 END) as low_risk_vendors,
        COUNT(CASE WHEN latest_risk.overall_risk_score >= 40 AND latest_risk.overall_risk_score < 60 THEN 1 END) as medium_risk_vendors,
        COUNT(CASE WHEN latest_risk.overall_risk_score >= 60 AND latest_risk.overall_risk_score < 80 THEN 1 END) as high_risk_vendors,
        COUNT(CASE WHEN latest_risk.overall_risk_score >= 80 THEN 1 END) as critical_risk_vendors,
        AVG(latest_risk.overall_risk_score) as avg_risk_score,
        COUNT(*) as total_active_vendors
      FROM vendors v
      JOIN (
        SELECT 
          vendor_id,
          overall_risk_score,
          ROW_NUMBER() OVER (PARTITION BY vendor_id ORDER BY assessed_at DESC) as rn
        FROM vendor_risk_scores
        WHERE assessed_at >= CURRENT_DATE - INTERVAL '7 days'
      ) latest_risk ON v.vendor_id = latest_risk.vendor_id
      WHERE v.status = 'active' AND latest_risk.rn = 1
    `;
    
    const healthResult = await dbService.query(healthQuery);
    const healthData = healthResult.rows[0];
    
    // Get single-source items
    const singleSourceQuery = `
      SELECT 
        COUNT(DISTINCT part_id) as single_source_items,
        COUNT(DISTINCT CONCAT(part_id, '-', vendor_id)) as total_sourcing_combinations
      FROM (
        SELECT 
          part_id,
          vendor_id,
          COUNT(*) OVER (PARTITION BY part_id) as vendor_count
        FROM vendor_pricing_history
        WHERE effective_date >= CURRENT_DATE - INTERVAL '90 days'
      ) part_vendors
      WHERE vendor_count = 1
    `;
    
    const singleSourceResult = await dbService.query(singleSourceQuery);
    const singleSourceData = singleSourceResult.rows[0];
    
    // Get backorder incidents
    const backorderQuery = `
      SELECT 
        COUNT(*) as backorder_incidents
      FROM vendor_orders
      WHERE order_status = 'shipped'
        AND actual_delivery_date > promised_delivery_date
        AND order_date >= CURRENT_DATE - INTERVAL '90 days'
    `;
    
    const backorderResult = await dbService.query(backorderQuery);
    const backorderData = backorderResult.rows[0];
    
    // Calculate overall health score (0-100, higher is better)
    const totalVendors = parseInt(healthData.total_active_vendors) || 1;
    const criticalRiskPct = (parseInt(healthData.critical_risk_vendors) / totalVendors) * 100;
    const highRiskPct = (parseInt(healthData.high_risk_vendors) / totalVendors) * 100;
    const mediumRiskPct = (parseInt(healthData.medium_risk_vendors) / totalVendors) * 100;
    const avgRiskScore = parseFloat(healthData.avg_risk_score) || 50;
    
    let healthScore = 100;
    healthScore -= criticalRiskPct * 2; // Critical risk vendors reduce score significantly
    healthScore -= highRiskPct * 1; // High risk vendors reduce score
    healthScore -= mediumRiskPct * 0.5; // Medium risk vendors slightly reduce score
    healthScore -= (avgRiskScore - 50) * 0.5; // Adjust based on average risk
    
    healthScore = Math.max(0, Math.min(100, healthScore));
    
    const supplyChainHealth: SupplyChainHealth = {
      overall_score: Math.round(healthScore * 100) / 100,
      single_source_items: parseInt(singleSourceData.single_source_items) || 0,
      total_items: parseInt(singleSourceData.total_sourcing_combinations) || 1,
      backorder_incidents: parseInt(backorderData.backorder_incidents) || 0,
      supply_disruptions: 0, // This would come from a separate incidents table
      risk_breakdown: {
        concentration_risk: Math.round((criticalRiskPct + highRiskPct) * 100) / 100,
        quality_risk: Math.round(avgRiskScore * 0.7 * 100) / 100, // Approximate
        delivery_risk: Math.round(avgRiskScore * 0.8 * 100) / 100, // Approximate
        financial_risk: Math.round(avgRiskScore * 0.6 * 100) / 100 // Approximate
      }
    };
    
    const response: ApiResponse<SupplyChainHealth> = {
      success: true,
      data: supplyChainHealth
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
 * GET /api/v1/analytics/category-analysis
 * Analyze category-level sourcing
 */
router.get('/category-analysis', async (req: Request, res: Response) => {
  try {
    const { category } = req.query;

    let query = `
      SELECT 
        vph.category,
        COUNT(DISTINCT vph.vendor_id) as supplier_count,
        COUNT(DISTINCT vph.part_id) as total_parts,
        COALESCE(SUM(vph.price), 0) as total_spend,
        COUNT(*) as price_entries,
        COALESCE(AVG(vph.price), 0) as avg_price,
        -- Calculate concentration ratio (top 3 suppliers / total spend)
        COALESCE((
          SELECT SUM(top3.spend)
          FROM (
            SELECT 
              vph2.vendor_id,
              SUM(vph2.price) as spend
            FROM vendor_pricing_history vph2
            WHERE vph2.category = vph.category
              AND vph2.effective_date >= CURRENT_DATE - INTERVAL '90 days'
            GROUP BY vph2.vendor_id
            ORDER BY spend DESC
            LIMIT 3
          ) top3
        ), 0) as top3_spend
      FROM vendor_pricing_history vph
      JOIN vendors v ON vph.vendor_id = v.vendor_id
      WHERE v.status = 'active'
        AND vph.effective_date >= CURRENT_DATE - INTERVAL '90 days'
    `;

    const params: any[] = [];

    if (category) {
      query += ` AND vph.category = $${params.length + 1}`;
      params.push(category);
    }

    query += `
      GROUP BY vph.category
      HAVING COUNT(DISTINCT vph.vendor_id) > 0
      ORDER BY total_spend DESC
    `;

    const result = await dbService.query(query, params);
    
    // Process results with additional analysis
    const categoryAnalysis: CategoryAnalysis[] = result.rows.map((row: any) => {
      const totalSpend = parseFloat(row.total_spend);
      const top3Spend = parseFloat(row.top3_spend);
      const concentrationRatio = totalSpend > 0 ? (top3Spend / totalSpend) * 100 : 0;
      
      return {
        category: row.category,
        supplier_count: parseInt(row.supplier_count),
        total_parts: parseInt(row.total_parts),
        total_spend: Math.round(totalSpend * 100) / 100,
        concentration_ratio: Math.round(concentrationRatio * 100) / 100,
        avg_price_trend: 'stable' as const, // This would need historical price data to calculate
        availability_rate: Math.round((parseInt(row.supplier_count) / 10) * 100), // Simplified
        recommendations: generateCategoryRecommendations(
          parseInt(row.supplier_count),
          concentrationRatio,
          'stable'
        )
      };
    });
    
    const response: ApiResponse<CategoryAnalysis[]> = {
      success: true,
      data: categoryAnalysis
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching category analysis:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch category analysis'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/analytics/sourcing-recommendations
 * Get AI-powered sourcing recommendations
 */
router.get('/sourcing-recommendations', async (req: Request, res: Response) => {
  try {
    const { scope = 'all', optimization_goal = 'cost' } = req.query;

    // This is a simplified recommendation engine
    // In a real implementation, this would use ML models
    
    const recommendations = [];
    
    if (scope === 'all' || scope === 'vendor') {
      // Get underperforming vendors
      const underperformingQuery = `
        SELECT 
          v.vendor_id,
          v.name,
          vs.overall_score,
          vs.quality_score,
          vs.reliability_score,
          vs.price_score
        FROM vendors v
        JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
        WHERE v.status = 'active'
          AND vs.calculated_at = (
            SELECT MAX(calculated_at) 
            FROM vendor_scorecards vs2 
            WHERE vs2.vendor_id = v.vendor_id
          )
          AND vs.overall_score < 70
        ORDER BY vs.overall_score ASC
        LIMIT 10
      `;
      
      const underperformingResult = await dbService.query(underperformingQuery);
      
      underperformingResult.rows.forEach((vendor: any) => {
        recommendations.push({
          recommendation_id: `vendor_improve_${vendor.vendor_id}`,
          category: 'General',
          current_vendor_id: vendor.vendor_id,
          recommended_vendor_id: null,
          impact_estimate: {
            cost_savings_pct: optimization_goal === 'cost' ? 15 : 5,
            quality_improvement_pct: 20,
            delivery_improvement_pct: 25,
            risk_reduction_score: 30
          },
          implementation_effort: 'medium' as const,
          confidence_score: 85,
          reasoning: `Vendor ${vendor.name} has low overall score (${vendor.overall_score}). Consider performance improvement plan or supplier replacement.`
        });
      });
    }
    
    if (scope === 'all' || scope === 'category') {
      // Get categories with high concentration
      const concentrationQuery = `
        SELECT 
          vph.category,
          COUNT(DISTINCT vph.vendor_id) as supplier_count,
          SUM(vph.price) as total_spend
        FROM vendor_pricing_history vph
        JOIN vendors v ON vph.vendor_id = v.vendor_id
        WHERE v.status = 'active'
          AND vph.effective_date >= CURRENT_DATE - INTERVAL '90 days'
        GROUP BY vph.category
        HAVING COUNT(DISTINCT vph.vendor_id) < 3
        ORDER BY total_spend DESC
        LIMIT 5
      `;
      
      const concentrationResult = await dbService.query(concentrationQuery);
      
      concentrationResult.rows.forEach((category: any) => {
        recommendations.push({
          recommendation_id: `diversify_${category.category}`,
          category: category.category,
          current_vendor_id: null,
          recommended_vendor_id: null,
          impact_estimate: {
            cost_savings_pct: optimization_goal === 'cost' ? 8 : 3,
            quality_improvement_pct: 10,
            delivery_improvement_pct: 15,
            risk_reduction_score: 40
          },
          implementation_effort: 'high' as const,
          confidence_score: 75,
          reasoning: `Category "${category.category}" has only ${category.supplier_count} supplier(s). Diversification recommended to reduce supply chain risk.`
        });
      });
    }
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: recommendations
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching sourcing recommendations:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch sourcing recommendations'
    };
    res.status(500).json(response);
  }
});

// Helper function to generate category-specific recommendations
function generateCategoryRecommendations(
  supplierCount: number, 
  concentrationRatio: number, 
  priceTrend: string
): string[] {
  const recommendations: string[] = [];
  
  if (supplierCount < 3) {
    recommendations.push('Consider adding more suppliers to reduce concentration risk');
  }
  
  if (concentrationRatio > 80) {
    recommendations.push('High supplier concentration - diversify sourcing');
  }
  
  if (priceTrend === 'increasing') {
    recommendations.push('Prices trending upward - consider long-term contracts');
  }
  
  if (supplierCount > 10) {
    recommendations.push('Large number of suppliers - consider consolidation');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('Category performance is acceptable');
  }
  
  return recommendations;
}

export { router as analyticsRoutes };