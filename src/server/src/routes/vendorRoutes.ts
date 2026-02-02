import express, { Request, Response } from 'express';
import { DatabaseService } from '../services/database';
import { ScoringService } from '../services/scoring';
import { RiskAssessmentService } from '../services/riskAssessment';
import { logger } from '../utils/logger';
import { Vendor, VendorScorecard, VendorPerformanceMetrics, ApiResponse } from '../../../shared/types';

const router = express.Router();

// Initialize services
const dbService = DatabaseService.getInstance();
const scoringService = new ScoringService(dbService);
const riskService = new RiskAssessmentService(dbService);

/**
 * GET /api/v1/vendors
 * List all vendors with current scores and basic metrics
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { 
      sort_by = 'overall_score', 
      tier, 
      search, 
      limit = '50', 
      offset = '0' 
    } = req.query;

    let query = `
      SELECT 
        v.vendor_id,
        v.name,
        v.country,
        v.contact_email,
        v.payment_terms,
        v.status,
        vs.overall_score,
        vs.quality_score,
        vs.reliability_score,
        vs.responsiveness_score,
        vs.price_score,
        vs.growth_score,
        vs.tier,
        vs.trend,
        COALESCE(SUM(vpd.revenue), 0) as total_revenue,
        COUNT(DISTINCT vpd.date) as performance_days
      FROM vendors v
      LEFT JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
        AND vs.calculated_at = (
          SELECT MAX(calculated_at) 
          FROM vendor_scorecards vs2 
          WHERE vs2.vendor_id = v.vendor_id
        )
      LEFT JOIN vendor_performance_daily vpd ON v.vendor_id = vpd.vendor_id
        AND vpd.date >= CURRENT_DATE - INTERVAL '30 days'
      WHERE v.status = 'active'
    `;

    const params: any[] = [];
    let paramCount = 0;

    // Add filters
    if (tier) {
      paramCount++;
      query += ` AND vs.tier = $${paramCount}`;
      params.push(tier);
    }

    if (search) {
      paramCount++;
      query += ` AND v.name ILIKE $${paramCount}`;
      params.push(`%${search}%`);
    }

    query += ` GROUP BY v.vendor_id, v.name, v.country, v.contact_email, v.payment_terms, v.status,
                      vs.overall_score, vs.quality_score, vs.reliability_score, 
                      vs.responsiveness_score, vs.price_score, vs.growth_score, vs.tier, vs.trend`;

    // Add sorting
    const validSortFields = ['overall_score', 'name', 'country', 'total_revenue', 'tier'];
    const sortField = validSortFields.includes(sort_by as string) ? sort_by : 'overall_score';
    query += ` ORDER BY ${sortField} DESC`;

    // Add pagination
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    params.push(parseInt(limit as string));

    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(parseInt(offset as string));

    const result = await dbService.query(query, params);
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: result.rows,
      pagination: {
        page: Math.floor(parseInt(offset as string) / parseInt(limit as string)) + 1,
        limit: parseInt(limit as string),
        total: result.rows.length, // This should be the total count in a real implementation
        totalPages: Math.ceil(result.rows.length / parseInt(limit as string))
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendors:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendors'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId
 * Get full vendor profile and details
 */
router.get('/:vendorId', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;

    // Get basic vendor info with latest scorecard
    const vendorQuery = `
      SELECT 
        v.*,
        vs.overall_score,
        vs.quality_score,
        vs.reliability_score,
        vs.responsiveness_score,
        vs.price_score,
        vs.growth_score,
        vs.tier,
        vs.trend,
        vs.calculated_at as scorecard_calculated_at
      FROM vendors v
      LEFT JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
        AND vs.calculated_at = (
          SELECT MAX(calculated_at) 
          FROM vendor_scorecards vs2 
          WHERE vs2.vendor_id = v.vendor_id
        )
      WHERE v.vendor_id = $1
    `;

    const vendorResult = await dbService.query(vendorQuery, [vendorId]);
    
    if (vendorResult.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Vendor not found'
      };
      return res.status(404).json(response);
    }

    const vendor = vendorResult.rows[0];

    // Get recent performance data
    const performanceQuery = `
      SELECT 
        date,
        on_time_delivery_pct,
        average_lead_time_days,
        availability_pct,
        defect_rate_pct,
        return_rate_pct,
        revenue
      FROM vendor_performance_daily
      WHERE vendor_id = $1 
        AND date >= CURRENT_DATE - INTERVAL '30 days'
      ORDER BY date DESC
      LIMIT 30
    `;

    const performanceResult = await dbService.query(performanceQuery, [vendorId]);

    // Get recent issues
    const issuesQuery = `
      SELECT 
        issue_id,
        issue_type,
        severity,
        title,
        status,
        created_at,
        resolved_at
      FROM vendor_issues
      WHERE vendor_id = $1
      ORDER BY created_at DESC
      LIMIT 10
    `;

    const issuesResult = await dbService.query(issuesQuery, [vendorId]);

    // Get active contracts
    const contractsQuery = `
      SELECT 
        contract_id,
        contract_name,
        start_date,
        end_date,
        payment_terms,
        volume_commitment,
        status
      FROM vendor_contracts
      WHERE vendor_id = $1 AND status = 'active'
      ORDER BY end_date ASC
    `;

    const contractsResult = await dbService.query(contractsQuery, [vendorId]);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        basic_info: {
          vendor_id: vendor.vendor_id,
          name: vendor.name,
          country: vendor.country,
          contact_email: vendor.contact_email,
          contact_phone: vendor.contact_phone,
          payment_terms: vendor.payment_terms,
          website: vendor.website,
          established_year: vendor.established_year,
          employee_count: vendor.employee_count,
          certifications: vendor.certifications,
          status: vendor.status
        },
        scorecard: {
          overall_score: vendor.overall_score,
          quality_score: vendor.quality_score,
          reliability_score: vendor.reliability_score,
          responsiveness_score: vendor.responsiveness_score,
          price_score: vendor.price_score,
          growth_score: vendor.growth_score,
          tier: vendor.tier,
          trend: vendor.trend,
          calculated_at: vendor.scorecard_calculated_at
        },
        recent_performance: performanceResult.rows,
        recent_issues: issuesResult.rows,
        active_contracts: contractsResult.rows
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor details:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor details'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId/scorecard
 * Get vendor scorecard (current & historical)
 */
router.get('/:vendorId/scorecard', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;
    const { date_range = '30', include_historical = 'false' } = req.query;

    // Get current scorecard
    const currentScoreQuery = `
      SELECT 
        vs.*,
        v.name as vendor_name
      FROM vendor_scorecards vs
      JOIN vendors v ON vs.vendor_id = v.vendor_id
      WHERE vs.vendor_id = $1
      ORDER BY vs.calculated_at DESC
      LIMIT 1
    `;

    const currentScoreResult = await dbService.query(currentScoreQuery, [vendorId]);
    
    if (currentScoreResult.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'No scorecard found for vendor'
      };
      return res.status(404).json(response);
    }

    const currentScore = currentScoreResult.rows[0];

    const response: ApiResponse<any> = {
      success: true,
      data: {
        overall_score: currentScore.overall_score,
        component_scores: {
          quality_score: currentScore.quality_score,
          reliability_score: currentScore.reliability_score,
          responsiveness_score: currentScore.responsiveness_score,
          price_score: currentScore.price_score,
          growth_score: currentScore.growth_score
        },
        tier: currentScore.tier,
        trend: currentScore.trend,
        calculated_at: currentScore.calculated_at,
        vendor_name: currentScore.vendor_name
      }
    };

    // Include historical data if requested
    if (include_historical === 'true') {
      const historicalQuery = `
        SELECT 
          calculated_at,
          overall_score,
          quality_score,
          reliability_score,
          responsiveness_score,
          price_score,
          growth_score,
          tier
        FROM vendor_scorecards
        WHERE vendor_id = $1
          AND calculated_at >= CURRENT_DATE - INTERVAL '${date_range} days'
        ORDER BY calculated_at ASC
      `;

      const historicalResult = await dbService.query(historicalQuery, [vendorId]);
      response.data.history = historicalResult.rows;
    }

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor scorecard:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor scorecard'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId/performance
 * Get vendor performance metrics over time
 */
router.get('/:vendorId/performance', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;
    const { 
      start_date, 
      end_date, 
      granularity = 'daily' 
    } = req.query;

    let dateFilter = '';
    const params: any[] = [vendorId];

    if (start_date && end_date) {
      dateFilter = `AND date >= $2 AND date <= $3`;
      params.push(start_date, end_date);
    } else {
      dateFilter = `AND date >= CURRENT_DATE - INTERVAL '90 days'`;
    }

    const performanceQuery = `
      SELECT 
        date,
        on_time_delivery_pct,
        average_lead_time_days,
        availability_pct,
        defect_rate_pct,
        return_rate_pct,
        response_time_hours,
        resolution_time_hours,
        orders_shipped,
        orders_on_time,
        defective_items,
        returned_items,
        revenue
      FROM vendor_performance_daily
      WHERE vendor_id = $1 ${dateFilter}
      ORDER BY date ASC
    `;

    const result = await dbService.query(performanceQuery, params);
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: result.rows
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor performance:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor performance'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId/pricing
 * Get vendor's pricing history for parts
 */
router.get('/:vendorId/pricing', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;
    const { part_ids, date_range = '365' } = req.query;

    let query = `
      SELECT 
        part_id,
        part_name,
        category,
        price,
        effective_date,
        expired_date,
        discount_pct,
        moq
      FROM vendor_pricing_history
      WHERE vendor_id = $1
        AND effective_date >= CURRENT_DATE - INTERVAL '${date_range} days'
    `;

    const params: any[] = [vendorId];

    if (part_ids) {
      const partArray = (part_ids as string).split(',');
      query += ` AND part_id = ANY($${params.length + 1})`;
      params.push(partArray);
    }

    query += ` ORDER BY part_id, effective_date DESC`;

    const result = await dbService.query(query, params);
    
    // Group by part_id for easier consumption
    const pricingByPart = result.rows.reduce((acc: any, row: any) => {
      if (!acc[row.part_id]) {
        acc[row.part_id] = {
          part_id: row.part_id,
          part_name: row.part_name,
          category: row.category,
          price_history: []
        };
      }
      acc[row.part_id].price_history.push({
        price: row.price,
        effective_date: row.effective_date,
        expired_date: row.expired_date,
        discount_pct: row.discount_pct,
        moq: row.moq
      });
      return acc;
    }, {});

    const response: ApiResponse<any> = {
      success: true,
      data: Object.values(pricingByPart)
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor pricing:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor pricing'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/comparison
 * Compare multiple vendors side-by-side
 */
router.get('/comparison', async (req: Request, res: Response) => {
  try {
    const { vendor_ids } = req.query;

    if (!vendor_ids) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'vendor_ids parameter is required'
      };
      return res.status(400).json(response);
    }

    const vendorArray = (vendor_ids as string).split(',');
    
    // Get vendor comparison data
    const comparisonQuery = `
      SELECT 
        v.vendor_id,
        v.name,
        COALESCE(vs.overall_score, 0) as overall_score,
        COALESCE(vs.quality_score, 0) as quality_score,
        COALESCE(vs.reliability_score, 0) as reliability_score,
        COALESCE(vs.responsiveness_score, 0) as responsiveness_score,
        COALESCE(vs.price_score, 0) as price_score,
        COALESCE(vs.growth_score, 0) as growth_score,
        COALESCE(vs.tier, 'bronze') as tier,
        COALESCE(AVG(vpd.average_lead_time_days), 0) as lead_time_days,
        COALESCE(AVG(vpd.on_time_delivery_pct), 0) as on_time_pct,
        COALESCE(AVG(vpd.defect_rate_pct), 0) as defect_rate_pct,
        COALESCE(AVG(vph.price), 0) as cost_per_unit
      FROM vendors v
      LEFT JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
        AND vs.calculated_at = (
          SELECT MAX(calculated_at) 
          FROM vendor_scorecards vs2 
          WHERE vs2.vendor_id = v.vendor_id
        )
      LEFT JOIN vendor_performance_daily vpd ON v.vendor_id = vpd.vendor_id
        AND vpd.date >= CURRENT_DATE - INTERVAL '30 days'
      LEFT JOIN vendor_pricing_history vph ON v.vendor_id = vph.vendor_id
        AND vph.effective_date >= CURRENT_DATE - INTERVAL '30 days'
      WHERE v.vendor_id = ANY($1)
      GROUP BY v.vendor_id, v.name, vs.overall_score, vs.quality_score, 
               vs.reliability_score, vs.responsiveness_score, vs.price_score, 
               vs.growth_score, vs.tier
      ORDER BY vs.overall_score DESC NULLS LAST
    `;

    const result = await dbService.query(comparisonQuery, [vendorArray]);
    
    if (result.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'No vendors found for comparison'
      };
      return res.status(404).json(response);
    }

    // Calculate best performers for each metric
    const metrics = [
      'overall_score', 'quality_score', 'reliability_score', 
      'responsiveness_score', 'price_score', 'growth_score',
      'lead_time_days', 'on_time_pct', 'defect_rate_pct', 'cost_per_unit'
    ];

    const bestPerformers: Record<string, string> = {};
    
    metrics.forEach(metric => {
      let bestVendor = '';
      let bestValue = metric.includes('defect_rate') || metric.includes('lead_time') || metric.includes('cost_per_unit') 
        ? Infinity : -Infinity;
      
      result.rows.forEach((vendor: any) => {
        const value = parseFloat(vendor[metric]) || 0;
        
        // For defect rate, lead time, and cost - lower is better
        if (metric.includes('defect_rate') || metric.includes('lead_time') || metric.includes('cost_per_unit')) {
          if (value < bestValue) {
            bestValue = value;
            bestVendor = vendor.vendor_id;
          }
        } else {
          // For other metrics - higher is better
          if (value > bestValue) {
            bestValue = value;
            bestVendor = vendor.vendor_id;
          }
        }
      });
      
      bestPerformers[metric] = bestVendor;
    });

    const response: ApiResponse<any> = {
      success: true,
      data: {
        vendors: result.rows,
        metrics,
        best_performers: bestPerformers,
        recommendations: [
          'Consider switching to vendors with better overall scores',
          'Evaluate cost-benefit trade-offs between quality and price',
          'Monitor trends over time rather than just current values'
        ]
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error comparing vendors:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to compare vendors'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId/issues
 * Get vendor issues & escalations
 */
router.get('/:vendorId/issues', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;
    const { status, issue_type, severity } = req.query;

    let query = `
      SELECT 
        issue_id,
        issue_type,
        severity,
        title,
        description,
        status,
        reported_by,
        assigned_to,
        created_at,
        resolved_at,
        resolution_notes,
        resolution_time_hours
      FROM vendor_issues
      WHERE vendor_id = $1
    `;

    const params: any[] = [vendorId];

    if (status) {
      query += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    if (issue_type) {
      query += ` AND issue_type = $${params.length + 1}`;
      params.push(issue_type);
    }

    if (severity) {
      query += ` AND severity = $${params.length + 1}`;
      params.push(severity);
    }

    query += ` ORDER BY created_at DESC`;

    const result = await dbService.query(query, params);
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: result.rows
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor issues:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor issues'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/vendors/:vendorId/contracts
 * Get vendor contracts
 */
router.get('/:vendorId/contracts', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;
    const { status = 'active' } = req.query;

    const query = `
      SELECT 
        contract_id,
        contract_name,
        start_date,
        end_date,
        payment_terms,
        volume_commitment,
        price_freeze_until,
        penalty_clause,
        status,
        created_at
      FROM vendor_contracts
      WHERE vendor_id = $1
        AND ($2 = 'all' OR status = $2)
      ORDER BY end_date ASC
    `;

    const result = await dbService.query(query, [vendorId, status]);
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: result.rows
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching vendor contracts:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch vendor contracts'
    };
    res.status(500).json(response);
  }
});

/**
 * POST /api/v1/vendors/:vendorId/recalculate-score
 * Manually trigger score recalculation for a vendor
 */
router.post('/:vendorId/recalculate-score', async (req: Request, res: Response) => {
  try {
    const { vendorId } = req.params;

    const score = await scoringService.calculateVendorScore(vendorId);
    
    if (score) {
      await scoringService['storeScorecard'](vendorId, score);
      
      const response: ApiResponse<any> = {
        success: true,
        data: {
          vendor_id: vendorId,
          overall_score: score.overall_score,
          tier: score.tier,
          trend: score.trend,
          recalculated_at: new Date()
        }
      };

      res.json(response);
    } else {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Failed to calculate vendor score'
      };
      res.status(500).json(response);
    }
    
  } catch (error) {
    logger.error('Error recalculating vendor score:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to recalculate vendor score'
    };
    res.status(500).json(response);
  }
});

export { router as vendorRoutes };