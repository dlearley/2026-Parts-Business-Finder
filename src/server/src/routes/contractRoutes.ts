import express, { Request, Response } from 'express';
import { DatabaseService } from '../services/database';
import { logger } from '../utils/logger';
import { ApiResponse } from '../../../shared/types';

const router = express.Router();

// Initialize services
const dbService = DatabaseService.getInstance();

/**
 * GET /api/v1/contracts
 * Get all vendor contracts with filtering and pagination
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { 
      status = 'active',
      vendor_id,
      expiring_in_days = '90',
      search,
      limit = '50',
      offset = '0'
    } = req.query;

    let query = `
      SELECT 
        vc.contract_id,
        vc.contract_name,
        vc.start_date,
        vc.end_date,
        vc.payment_terms,
        vc.volume_commitment,
        vc.price_freeze_until,
        vc.penalty_clause,
        vc.status,
        v.vendor_id,
        v.name as vendor_name,
        v.contact_email,
        v.country,
        CASE 
          WHEN vc.end_date <= CURRENT_DATE + INTERVAL '${expiring_in_days} days' 
               AND vc.end_date > CURRENT_DATE 
          THEN true 
          ELSE false 
        END as expiring_soon,
        CASE 
          WHEN vc.end_date <= CURRENT_DATE THEN true 
          ELSE false 
        END as expired,
        EXTRACT(DAYS FROM vc.end_date - CURRENT_DATE) as days_to_expiry
      FROM vendor_contracts vc
      JOIN vendors v ON vc.vendor_id = v.vendor_id
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCount = 0;

    // Add filters
    if (status !== 'all') {
      paramCount++;
      query += ` AND vc.status = $${paramCount}`;
      params.push(status);
    }

    if (vendor_id) {
      paramCount++;
      query += ` AND vc.vendor_id = $${paramCount}`;
      params.push(vendor_id);
    }

    if (search) {
      paramCount++;
      query += ` AND (vc.contract_name ILIKE $${paramCount} OR v.name ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    query += ` ORDER BY 
      CASE WHEN vc.status = 'active' AND vc.end_date <= CURRENT_DATE + INTERVAL '30 days' THEN 1
           WHEN vc.status = 'active' AND vc.end_date <= CURRENT_DATE + INTERVAL '60 days' THEN 2
           WHEN vc.status = 'active' THEN 3
           ELSE 4
      END,
      vc.end_date ASC`;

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
        total: result.rows.length,
        totalPages: Math.ceil(result.rows.length / parseInt(limit as string))
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching contracts:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch contracts'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/contracts/:contractId
 * Get specific contract details
 */
router.get('/:contractId', async (req: Request, res: Response) => {
  try {
    const { contractId } = req.params;

    const query = `
      SELECT 
        vc.*,
        v.name as vendor_name,
        v.country,
        v.contact_email,
        v.contact_phone,
        v.payment_terms as vendor_payment_terms
      FROM vendor_contracts vc
      JOIN vendors v ON vc.vendor_id = v.vendor_id
      WHERE vc.contract_id = $1
    `;

    const result = await dbService.query(query, [contractId]);
    
    if (result.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Contract not found'
      };
      return res.status(404).json(response);
    }

    const contract = result.rows[0];

    // Get contract amendment history (placeholder - would need amendment table)
    const amendmentHistory = []; // TODO: Implement when amendment table is added

    // Get compliance metrics
    const complianceQuery = `
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) as delivered_orders,
        SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        AVG(CASE WHEN order_value IS NOT NULL THEN order_value END) as avg_order_value,
        SUM(order_value) as total_order_value
      FROM vendor_orders
      WHERE vendor_id = $1
        AND order_date BETWEEN $2 AND $3
    `;

    const complianceResult = await dbService.query(complianceQuery, [
      contract.vendor_id,
      contract.start_date,
      contract.end_date
    ]);

    const compliance = complianceResult.rows[0];
    const complianceRate = compliance.total_orders > 0 ? 
      (compliance.delivered_orders / compliance.total_orders) * 100 : 0;

    const response: ApiResponse<any> = {
      success: true,
      data: {
        contract_details: contract,
        compliance_metrics: {
          total_orders: parseInt(compliance.total_orders) || 0,
          delivered_orders: parseInt(compliance.delivered_orders) || 0,
          cancelled_orders: parseInt(compliance.cancelled_orders) || 0,
          compliance_rate: Math.round(complianceRate * 100) / 100,
          avg_order_value: parseFloat(compliance.avg_order_value) || 0,
          total_order_value: parseFloat(compliance.total_order_value) || 0
        },
        amendment_history: amendmentHistory
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching contract details:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch contract details'
    };
    res.status(500).json(response);
  }
});

/**
 * POST /api/v1/contracts
 * Create new vendor contract
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      vendor_id,
      contract_name,
      start_date,
      end_date,
      payment_terms,
      volume_commitment,
      price_freeze_until,
      penalty_clause
    } = req.body;

    // Validate required fields
    if (!vendor_id || !contract_name || !start_date || !end_date) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Missing required fields: vendor_id, contract_name, start_date, end_date'
      };
      return res.status(400).json(response);
    }

    // Check if vendor exists
    const vendorCheck = await dbService.query(
      'SELECT vendor_id FROM vendors WHERE vendor_id = $1', 
      [vendor_id]
    );

    if (vendorCheck.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Vendor not found'
      };
      return res.status(404).json(response);
    }

    const query = `
      INSERT INTO vendor_contracts (
        vendor_id,
        contract_name,
        start_date,
        end_date,
        payment_terms,
        volume_commitment,
        price_freeze_until,
        penalty_clause,
        status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
      RETURNING *
    `;

    const result = await dbService.query(query, [
      vendor_id,
      contract_name,
      start_date,
      end_date,
      payment_terms,
      volume_commitment,
      price_freeze_until,
      penalty_clause
    ]);

    const response: ApiResponse<any> = {
      success: true,
      data: result.rows[0],
      message: 'Contract created successfully'
    };

    res.status(201).json(response);
    
  } catch (error) {
    logger.error('Error creating contract:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to create contract'
    };
    res.status(500).json(response);
  }
});

/**
 * PUT /api/v1/contracts/:contractId
 * Update contract details
 */
router.put('/:contractId', async (req: Request, res: Response) => {
  try {
    const { contractId } = req.params;
    const {
      contract_name,
      start_date,
      end_date,
      payment_terms,
      volume_commitment,
      price_freeze_until,
      penalty_clause,
      status
    } = req.body;

    // Build dynamic update query
    const updateFields = [];
    const values = [];
    let paramCount = 0;

    if (contract_name !== undefined) {
      paramCount++;
      updateFields.push(`contract_name = $${paramCount}`);
      values.push(contract_name);
    }

    if (start_date !== undefined) {
      paramCount++;
      updateFields.push(`start_date = $${paramCount}`);
      values.push(start_date);
    }

    if (end_date !== undefined) {
      paramCount++;
      updateFields.push(`end_date = $${paramCount}`);
      values.push(end_date);
    }

    if (payment_terms !== undefined) {
      paramCount++;
      updateFields.push(`payment_terms = $${paramCount}`);
      values.push(payment_terms);
    }

    if (volume_commitment !== undefined) {
      paramCount++;
      updateFields.push(`volume_commitment = $${paramCount}`);
      values.push(volume_commitment);
    }

    if (price_freeze_until !== undefined) {
      paramCount++;
      updateFields.push(`price_freeze_until = $${paramCount}`);
      values.push(price_freeze_until);
    }

    if (penalty_clause !== undefined) {
      paramCount++;
      updateFields.push(`penalty_clause = $${paramCount}`);
      values.push(penalty_clause);
    }

    if (status !== undefined) {
      paramCount++;
      updateFields.push(`status = $${paramCount}`);
      values.push(status);
    }

    if (updateFields.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'No fields to update'
      };
      return res.status(400).json(response);
    }

    paramCount++;
    values.push(contractId);

    const query = `
      UPDATE vendor_contracts 
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE contract_id = $${paramCount}
      RETURNING *
    `;

    const result = await dbService.query(query, values);
    
    if (result.rows.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Contract not found'
      };
      return res.status(404).json(response);
    }

    const response: ApiResponse<any> = {
      success: true,
      data: result.rows[0],
      message: 'Contract updated successfully'
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error updating contract:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to update contract'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/contracts/expiring
 * Get contracts expiring within specified days
 */
router.get('/alerts/expiring', async (req: Request, res: Response) => {
  try {
    const { days = '30' } = req.query;

    const query = `
      SELECT 
        vc.contract_id,
        vc.contract_name,
        vc.end_date,
        vc.payment_terms,
        v.vendor_id,
        v.name as vendor_name,
        v.contact_email,
        EXTRACT(DAYS FROM vc.end_date - CURRENT_DATE) as days_to_expiry,
        CASE 
          WHEN vc.end_date <= CURRENT_DATE THEN 'expired'
          WHEN vc.end_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'urgent'
          WHEN vc.end_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'warning'
          ELSE 'normal'
        END as urgency_level
      FROM vendor_contracts vc
      JOIN vendors v ON vc.vendor_id = v.vendor_id
      WHERE vc.status = 'active'
        AND vc.end_date <= CURRENT_DATE + INTERVAL '${days} days'
      ORDER BY vc.end_date ASC
    `;

    const result = await dbService.query(query);
    
    const response: ApiResponse<any[]> = {
      success: true,
      data: result.rows
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching expiring contracts:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch expiring contracts'
    };
    res.status(500).json(response);
  }
});

/**
 * GET /api/v1/contracts/analytics
 * Get contract analytics and insights
 */
router.get('/analytics/overview', async (req: Request, res: Response) => {
  try {
    const analyticsQuery = `
      SELECT 
        COUNT(*) as total_contracts,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_contracts,
        COUNT(CASE WHEN status = 'expired' THEN 1 END) as expired_contracts,
        COUNT(CASE WHEN end_date <= CURRENT_DATE + INTERVAL '30 days' AND status = 'active' THEN 1 END) as expiring_soon,
        COUNT(CASE WHEN end_date <= CURRENT_DATE AND status = 'active' THEN 1 END) as overdue_contracts,
        AVG(CASE WHEN end_date > start_date THEN end_date - start_date END) as avg_contract_duration_days,
        SUM(CASE WHEN status = 'active' THEN volume_commitment ELSE 0 END) as total_volume_commitments,
        COUNT(DISTINCT vendor_id) as unique_vendors
      FROM vendor_contracts
    `;

    const result = await dbService.query(analyticsQuery);
    const analytics = result.rows[0];

    // Get contract status distribution
    const statusQuery = `
      SELECT 
        status,
        COUNT(*) as count,
        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
      FROM vendor_contracts
      GROUP BY status
      ORDER BY count DESC
    `;

    const statusResult = await dbService.query(statusQuery);

    // Get top vendors by contract value
    const topVendorsQuery = `
      SELECT 
        v.name as vendor_name,
        COUNT(*) as contract_count,
        SUM(CASE WHEN vc.status = 'active' THEN vc.volume_commitment ELSE 0 END) as total_commitment,
        AVG(CASE WHEN vc.end_date > vc.start_date THEN vc.end_date - vc.start_date END) as avg_duration
      FROM vendor_contracts vc
      JOIN vendors v ON vc.vendor_id = v.vendor_id
      GROUP BY v.vendor_id, v.name
      ORDER BY contract_count DESC, total_commitment DESC
      LIMIT 10
    `;

    const topVendorsResult = await dbService.query(topVendorsQuery);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        overview: {
          total_contracts: parseInt(analytics.total_contracts) || 0,
          active_contracts: parseInt(analytics.active_contracts) || 0,
          expired_contracts: parseInt(analytics.expired_contracts) || 0,
          expiring_soon: parseInt(analytics.expiring_soon) || 0,
          overdue_contracts: parseInt(analytics.overdue_contracts) || 0,
          avg_contract_duration_days: parseFloat(analytics.avg_contract_duration_days || '0'),
          total_volume_commitments: parseInt(analytics.total_volume_commitments) || 0,
          unique_vendors: parseInt(analytics.unique_vendors) || 0
        },
        status_distribution: statusResult.rows,
        top_vendors_by_contracts: topVendorsResult.rows
      }
    };

    res.json(response);
    
  } catch (error) {
    logger.error('Error fetching contract analytics:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: 'Failed to fetch contract analytics'
    };
    res.status(500).json(response);
  }
});

export { router as contractRoutes };