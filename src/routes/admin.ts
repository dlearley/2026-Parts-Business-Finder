import { Router, Request, Response } from 'express';
import prisma from '../services/prisma.service';
import { getFraudStatistics } from '../services/fraud.service';
import { cleanupOldExchangeRates } from '../services/exchangeRate.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

const router = Router();

// Admin dashboard - overview statistics
router.get('/dashboard', async (req: Request, res: Response, next) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Get various statistics
    const [
      totalRevenue,
      totalOrders,
      totalCustomers,
      pendingPayments,
      failedPayments,
      pendingRefunds,
      activeDisputes,
      recentOrders,
    ] = await Promise.all([
      // Total revenue from captured payments
      prisma.payment.aggregate({
        where: {
          status: 'CAPTURED',
          createdAt: { gte: startDate },
        },
        _sum: { amount: true },
      }),

      // Total orders
      prisma.order.count({
        where: { createdAt: { gte: startDate } },
      }),

      // Total customers (active)
      prisma.customer.count({
        where: { isActive: true },
      }),

      // Pending payments
      prisma.payment.count({
        where: { status: 'PENDING' },
      }),

      // Failed payments in last 24 hours
      prisma.payment.count({
        where: {
          status: 'FAILED',
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      }),

      // Pending refunds
      prisma.refund.count({
        where: { status: 'PENDING' },
      }),

      // Active disputes
      prisma.dispute.count({
        where: {
          status: {
            in: ['NEEDS_RESPONSE', 'UNDER_REVIEW', 'WARNING_NEEDS_RESPONSE', 'WARNING_UNDER_REVIEW'],
          },
        },
      }),

      // Recent orders
      prisma.order.findMany({
        where: { createdAt: { gte: startDate } },
        include: {
          customer: {
            select: {
              email: true,
              firstName: true,
              lastName: true,
              company: true,
            },
          },
          items: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    // Get revenue by payment method
    const revenueByPaymentMethod = await prisma.payment.groupBy({
      by: ['paymentMethod'],
      where: {
        status: 'CAPTURED',
        createdAt: { gte: startDate },
      },
      _sum: { amount: true },
    });

    // Get revenue by day
    const revenueByDay = await prisma.$queryRaw`
      SELECT
        DATE(created_at) as date,
        SUM(CAST(amount AS NUMERIC)) as revenue
      FROM payments
      WHERE status = 'CAPTURED'
        AND created_at >= ${startDate}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `;

    // Get fraud statistics
    const fraudStats = await getFraudStatistics(days);

    res.json({
      success: true,
      data: {
        overview: {
          totalRevenue: parseFloat(totalRevenue._sum.amount?.toString() || '0'),
          totalOrders,
          totalCustomers,
          pendingPayments,
          failedPayments,
          pendingRefunds,
          activeDisputes,
        },
        revenueByPaymentMethod,
        revenueByDay,
        recentOrders,
        fraudStatistics: fraudStats,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Revenue analytics
router.get('/revenue', async (req: Request, res: Response, next) => {
  try {
    const { startDate, endDate, currency, groupBy = 'day' } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const where: any = {
      status: 'CAPTURED',
      createdAt: { gte: start, lte: end },
    };

    if (currency) {
      where.currency = currency;
    }

    // Get revenue data
    const revenue = await prisma.payment.groupBy({
      by: ['currency'],
      where,
      _sum: { amount: true },
      _count: { id: true },
    });

    // Get top customers by revenue
    const topCustomers = await prisma.$queryRaw`
      SELECT
        c.id,
        c.email,
        c.company,
        COALESCE(SUM(p.amount), 0) as total_spent,
        COUNT(p.id) as order_count
      FROM customers c
      LEFT JOIN payments p ON c.id = p.customer_id
        AND p.status = 'CAPTURED'
        AND p.created_at >= ${start}
        AND p.created_at <= ${end}
      GROUP BY c.id, c.email, c.company
      ORDER BY total_spent DESC
      LIMIT 10
    `;

    // Get revenue by vendor
    const revenueByVendor = await prisma.$queryRaw`
      SELECT
        vendor_id,
        COUNT(*) as order_count,
        SUM(total_price) as total_revenue
      FROM order_items
      JOIN orders ON order_items.order_id = orders.id
      WHERE orders.created_at >= ${start}
        AND orders.created_at <= ${end}
      GROUP BY vendor_id
      ORDER BY total_revenue DESC
      LIMIT 10
    `;

    res.json({
      success: true,
      data: {
        totalRevenue: revenue.reduce((sum, r) => sum + parseFloat(r._sum.amount?.toString() || '0'), 0),
        byCurrency: revenue,
        topCustomers,
        revenueByVendor,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Payment analytics
router.get('/payments/analytics', async (req: Request, res: Response, next) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Get payment statistics
    const [
      totalPayments,
      successfulPayments,
      failedPayments,
      averagePaymentAmount,
      paymentMethodBreakdown,
    ] = await Promise.all([
      prisma.payment.count({
        where: { createdAt: { gte: startDate } },
      }),
      prisma.payment.count({
        where: {
          status: 'CAPTURED',
          createdAt: { gte: startDate },
        },
      }),
      prisma.payment.count({
        where: {
          status: 'FAILED',
          createdAt: { gte: startDate },
        },
      }),
      prisma.payment.aggregate({
        where: {
          status: 'CAPTURED',
          createdAt: { gte: startDate },
        },
        _avg: { amount: true },
      }),
      prisma.payment.groupBy({
        by: ['status'],
        where: { createdAt: { gte: startDate } },
        _count: { id: true },
        _sum: { amount: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        totalPayments,
        successfulPayments,
        failedPayments,
        successRate: totalPayments > 0 ? (successfulPayments / totalPayments) * 100 : 0,
        averagePaymentAmount: parseFloat(averagePaymentAmount._avg.amount?.toString() || '0'),
        paymentMethodBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
});

// List all payments (admin)
router.get('/payments', async (req: Request, res: Response, next) => {
  try {
    const {
      status,
      customerId,
      startDate,
      endDate,
      page = '1',
      limit = '50',
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (status) where.status = status as string;
    if (customerId) where.customerId = customerId as string;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          order: {
            select: {
              orderNumber: true,
              createdAt: true,
            },
          },
          customer: {
            select: {
              email: true,
              firstName: true,
              lastName: true,
              company: true,
            },
          },
          paymentMethod: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.payment.count({ where }),
    ]);

    res.json({
      success: true,
      data: payments,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// List all refunds (admin)
router.get('/refunds', async (req: Request, res: Response, next) => {
  try {
    const { status, startDate, endDate, page = '1', limit = '50' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (status) where.status = status as string;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [refunds, total] = await Promise.all([
      prisma.refund.findMany({
        where,
        include: {
          payment: {
            include: {
              order: {
                select: {
                  orderNumber: true,
                },
              },
              customer: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.refund.count({ where }),
    ]);

    res.json({
      success: true,
      data: refunds,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// List all disputes (admin)
router.get('/disputes', async (req: Request, res: Response, next) => {
  try {
    const { status, startDate, endDate, page = '1', limit = '50' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (status) where.status = status as string;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [disputes, total] = await Promise.all([
      prisma.dispute.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.dispute.count({ where }),
    ]);

    res.json({
      success: true,
      data: disputes,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Vendor payout management
router.get('/payouts', async (req: Request, res: Response, next) => {
  try {
    const { status, vendorId, startDate, endDate, page = '1', limit = '50' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (status) where.status = status as string;
    if (vendorId) where.vendorId = vendorId as string;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [payouts, total] = await Promise.all([
      prisma.vendorPayout.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.vendorPayout.count({ where }),
    ]);

    // Calculate totals
    const [pendingAmount, paidAmount] = await Promise.all([
      prisma.vendorPayout.aggregate({
        where: { status: 'PENDING' },
        _sum: { amount: true },
      }),
      prisma.vendorPayout.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        payouts,
        summary: {
          pendingAmount: parseFloat(pendingAmount._sum.amount?.toString() || '0'),
          paidAmount: parseFloat(paidAmount._sum.amount?.toString() || '0'),
        },
      },
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Fraud detection logs
router.get('/fraud-logs', async (req: Request, res: Response, next) => {
  try {
    const { level, action, startDate, endDate, page = '1', limit = '50' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (level) where.level = level as string;
    if (action) where.actionTaken = action as string;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [logs, total] = await Promise.all([
      prisma.fraudLog.findMany({
        where,
        include: {
          order: {
            select: {
              orderNumber: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.fraudLog.count({ where }),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Tax configuration
router.get('/tax-rates', async (req: Request, res: Response, next) => {
  try {
    const { country, isActive } = req.query;

    const where: any = {};
    if (country) where.country = country as string;
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const taxRates = await prisma.taxRate.findMany({
      where,
      orderBy: [{ country: 'asc' }, { state: 'asc' }],
    });

    res.json({
      success: true,
      data: taxRates,
    });
  } catch (error) {
    next(error);
  }
});

// Coupon management
router.get('/coupons', async (req: Request, res: Response, next) => {
  try {
    const { isActive, code, page = '1', limit = '50' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (code) where.code = { contains: code as string, mode: 'insensitive' };

    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.coupon.count({ where }),
    ]);

    res.json({
      success: true,
      data: coupons,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Financial reports
router.get('/reports/daily', async (req: Request, res: Response, next) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const [payments, orders, refunds, disputes] = await Promise.all([
      prisma.payment.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
        include: {
          customer: true,
        },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
      }),
      prisma.refund.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
      }),
      prisma.dispute.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
      }),
    ]);

    const totalRevenue = payments
      .filter(p => p.status === 'CAPTURED')
      .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0);

    const totalRefunds = refunds
      .filter(r => r.status === 'COMPLETED')
      .reduce((sum, r) => sum + parseFloat(r.amount.toString()), 0);

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        summary: {
          totalOrders: orders.length,
          totalPayments: payments.length,
          successfulPayments: payments.filter(p => p.status === 'CAPTURED').length,
          failedPayments: payments.filter(p => p.status === 'FAILED').length,
          totalRevenue,
          totalRefunds,
          netRevenue: totalRevenue - totalRefunds,
          newDisputes: disputes.length,
        },
        payments,
        orders,
        refunds,
        disputes,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Maintenance tasks
router.post('/maintenance', async (req: Request, res: Response, next) => {
  try {
    const { task } = req.body;

    let result;

    switch (task) {
      case 'cleanup-exchange-rates':
        result = await cleanupOldExchangeRates(30);
        break;

      default:
        throw new AppError('Unknown maintenance task', 400);
    }

    res.json({
      success: true,
      message: 'Maintenance task completed',
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
