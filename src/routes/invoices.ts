import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../services/prisma.service';
import invoiceService from '../services/invoice.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';
import fs from 'fs';
import path from 'path';

const router = Router();

// Get invoice by ID
router.get('/:invoiceId', async (req: Request, res: Response, next) => {
  try {
    const { invoiceId } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        order: {
          include: {
            customer: true,
            items: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
});

// Get invoice by invoice number
router.get('/number/:invoiceNumber', async (req: Request, res: Response, next) => {
  try {
    const { invoiceNumber } = req.params;

    const invoice = await invoiceService.getInvoiceByNumber(invoiceNumber);

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
});

// Get customer invoices
router.get('/customer/:customerId', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const { status, page = '1', limit = '20' } = req.query;

    const result = await invoiceService.getCustomerInvoices(
      customerId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    // Filter by status if provided
    if (status) {
      result.invoices = result.invoices.filter(
        (inv: any) => inv.status === status
      );
    }

    res.json({
      success: true,
      data: result.invoices,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
});

// Download invoice PDF
router.get('/:invoiceId/download', async (req: Request, res: Response, next) => {
  try {
    const { invoiceId } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    // Generate PDF if not exists
    if (!invoice.pdfUrl) {
      await invoiceService.saveInvoicePDF(invoiceId);
    }

    const filePath = path.join(
      process.cwd(),
      'invoices',
      `${invoice.invoiceNumber}.pdf`
    );

    if (!fs.existsSync(filePath)) {
      throw new AppError('Invoice PDF not found', 404);
    }

    res.download(filePath, `${invoice.invoiceNumber}.pdf`, (err) => {
      if (err) {
        logger.error('Failed to download invoice PDF', {
          invoiceId,
          error: err.message,
        });
      }
    });
  } catch (error) {
    next(error);
  }
});

// Resend invoice email
router.post('/:invoiceId/resend', async (req: Request, res: Response, next) => {
  try {
    const { invoiceId } = req.params;

    await invoiceService.sendInvoiceEmail(invoiceId);

    res.json({
      success: true,
      message: 'Invoice email sent successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Update invoice status (admin)
router.patch('/:invoiceId/status', async (req: Request, res: Response, next) => {
  try {
    const { invoiceId } = req.params;
    const { status } = req.body;

    if (
      !['DRAFT', 'SENT', 'VIEWED', 'PAID', 'PARTIALLY_PAID', 'OVERDUE', 'VOIDED'].includes(
        status
      )
    ) {
      throw new AppError('Invalid invoice status', 400);
    }

    const invoice = await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status },
    });

    logger.info('Invoice status updated', {
      invoiceId,
      invoiceNumber: invoice.invoiceNumber,
      status,
    });

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
});

// Generate invoice for existing order
router.post('/from-order/:orderId', async (req: Request, res: Response, next) => {
  try {
    const { orderId } = req.params;

    const invoice = await invoiceService.createInvoiceFromOrder(orderId);

    // Generate PDF
    await invoiceService.saveInvoicePDF(invoice.id);

    res.status(201).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
});

// List all invoices (admin)
router.get('/', async (req: Request, res: Response, next) => {
  try {
    const { status, page = '1', limit = '20', dateFrom, dateTo } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};

    if (status) {
      where.status = status as string;
    }

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom as string);
      }
      if (dateTo) {
        where.createdAt.lte = new Date(dateTo as string);
      }
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          order: {
            select: {
              orderNumber: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json({
      success: true,
      data: invoices,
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

export default router;
