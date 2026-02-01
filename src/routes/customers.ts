import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { hash } from 'bcryptjs';
import prisma from '../services/prisma.service';
import invoiceService from '../services/invoice.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

const router = Router();

// Validation schemas
const createCustomerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  company: z.string().optional(),
  taxId: z.string().optional(),
  phone: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

const updateCustomerSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  company: z.string().optional(),
  taxId: z.string().optional(),
  phone: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

const createAddressSchema = z.object({
  type: z.enum(['BILLING', 'SHIPPING']).default('BILLING'),
  firstName: z.string(),
  lastName: z.string(),
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  country: z.string(),
  isDefault: z.boolean().default(false),
});

// Create customer
router.post('/', async (req: Request, res: Response, next) => {
  try {
    const validated = createCustomerSchema.parse(req.body);

    // Check if email already exists
    const existingCustomer = await prisma.customer.findUnique({
      where: { email: validated.email },
    });

    if (existingCustomer) {
      throw new AppError('Customer with this email already exists', 409);
    }

    // Hash password if provided
    let passwordHash;
    if (validated.password) {
      passwordHash = await hash(validated.password, 10);
    }

    // Create customer
    const customer = await prisma.customer.create({
      data: {
        email: validated.email,
        passwordHash,
        firstName: validated.firstName,
        lastName: validated.lastName,
        company: validated.company,
        taxId: validated.taxId,
        phone: validated.phone,
        metadata: validated.metadata || {},
      },
    });

    logger.info('Customer created', {
      customerId: customer.id,
      email: customer.email,
    });

    res.status(201).json({
      success: true,
      data: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        company: customer.company,
        taxId: customer.taxId,
        phone: customer.phone,
        createdAt: customer.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get customer by ID
router.get('/:customerId', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        company: true,
        taxId: true,
        phone: true,
        isGuest: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        billingAddresses: true,
        orders: {
          select: {
            id: true,
            orderNumber: true,
            total: true,
            status: true,
            paymentStatus: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        subscriptions: {
          where: { status: 'ACTIVE' },
        },
      },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    // Get customer statistics
    const [totalOrders, totalSpent, unpaidInvoices] = await Promise.all([
      prisma.order.count({
        where: { customerId },
      }),
      prisma.order.aggregate({
        where: { customerId, paymentStatus: 'CAPTURED' },
        _sum: { total: true },
      }),
      prisma.invoice.count({
        where: {
          customerId,
          status: { in: ['SENT', 'OVERDUE', 'PARTIALLY_PAID'] },
        },
      }),
    ]);

    res.json({
      success: true,
      data: {
        ...customer,
        statistics: {
          totalOrders,
          totalSpent: parseFloat(totalSpent._sum.total?.toString() || '0'),
          unpaidInvoices,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// Update customer
router.patch('/:customerId', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const validated = updateCustomerSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data: {
        firstName: validated.firstName,
        lastName: validated.lastName,
        company: validated.company,
        taxId: validated.taxId,
        phone: validated.phone,
        metadata: validated.metadata ? {
          ...customer.metadata,
          ...validated.metadata,
        } : undefined,
      },
    });

    logger.info('Customer updated', {
      customerId,
      email: updated.email,
    });

    res.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
});

// Add address
router.post('/:customerId/addresses', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const validated = createAddressSchema.parse(req.body);

    // If setting as default, remove default from other addresses of same type
    if (validated.isDefault) {
      await prisma.address.updateMany({
        where: {
          customerId,
          type: validated.type,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    const address = await prisma.address.create({
      data: {
        customerId,
        ...validated,
      },
    });

    logger.info('Address added', {
      addressId: address.id,
      customerId,
      type: address.type,
    });

    res.status(201).json({
      success: true,
      data: address,
    });
  } catch (error) {
    next(error);
  }
});

// Get customer addresses
router.get('/:customerId/addresses', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const { type } = req.query;

    const where: any = { customerId };
    if (type) {
      where.type = type as string;
    }

    const addresses = await prisma.address.findMany({
      where,
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      success: true,
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
});

// Update address
router.patch('/:customerId/addresses/:addressId', async (req: Request, res: Response, next) => {
  try {
    const { customerId, addressId } = req.params;
    const { isDefault, ...addressData } = req.body;

    // Verify address belongs to customer
    const address = await prisma.address.findFirst({
      where: { id: addressId, customerId },
    });

    if (!address) {
      throw new AppError('Address not found', 404);
    }

    // If setting as default, remove default from other addresses of same type
    if (isDefault) {
      await prisma.address.updateMany({
        where: {
          customerId,
          type: address.type,
          id: { not: addressId },
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    const updated = await prisma.address.update({
      where: { id: addressId },
      data: {
        ...addressData,
        isDefault,
      },
    });

    logger.info('Address updated', {
      addressId,
      customerId,
    });

    res.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
});

// Delete address
router.delete('/:customerId/addresses/:addressId', async (req: Request, res: Response, next) => {
  try {
    const { customerId, addressId } = req.params;

    // Verify address belongs to customer
    const address = await prisma.address.findFirst({
      where: { id: addressId, customerId },
    });

    if (!address) {
      throw new AppError('Address not found', 404);
    }

    await prisma.address.delete({
      where: { id: addressId },
    });

    logger.info('Address deleted', {
      addressId,
      customerId,
    });

    res.json({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Get customer billing history
router.get('/:customerId/billing-history', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const { page = '1', limit = '20' } = req.query;

    const result = await invoiceService.getCustomerInvoices(
      customerId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// Get customer credits
router.get('/:customerId/credits', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;

    const credits = await prisma.customerCredit.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate total available credit
    const totalCredit = credits.reduce(
      (sum, credit) => sum + parseFloat(credit.balance.toString()),
      0
    );

    res.json({
      success: true,
      data: {
        credits,
        totalCredit,
        availableCredit: totalCredit,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Deactivate customer
router.post('/:customerId/deactivate', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    await prisma.customer.update({
      where: { id: customerId },
      data: { isActive: false },
    });

    logger.info('Customer deactivated', {
      customerId,
      email: customer.email,
    });

    res.json({
      success: true,
      message: 'Customer deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Reactivate customer
router.post('/:customerId/reactivate', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    await prisma.customer.update({
      where: { id: customerId },
      data: { isActive: true },
    });

    logger.info('Customer reactivated', {
      customerId,
      email: customer.email,
    });

    res.json({
      success: true,
      message: 'Customer reactivated successfully',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
