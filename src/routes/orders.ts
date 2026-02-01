import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../services/prisma.service';
import { calculateTax } from '../services/tax.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

const router = Router();

// Validation schemas
const createOrderSchema = z.object({
  customerId: z.string(),
  currency: z.string().default('USD'),
  items: z.array(
    z.object({
      productId: z.string(),
      productName: z.string(),
      quantity: z.number().positive(),
      unitPrice: z.number().positive(),
      vendorId: z.string().optional(),
    })
  ),
  shippingAddress: z.object({
    firstName: z.string(),
    lastName: z.string(),
    line1: z.string(),
    line2: z.string().optional(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string(),
    country: z.string(),
  }),
  billingAddress: z.object({
    firstName: z.string(),
    lastName: z.string(),
    line1: z.string(),
    line2: z.string().optional(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string(),
    country: z.string(),
  }).optional(),
  shippingCost: z.number().default(0),
  couponCode: z.string().optional(),
  notes: z.string().optional(),
  isGuest: z.boolean().default(false),
  customerEmail: z.string().email().optional(),
  taxId: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

// Generate unique order number
const generateOrderNumber = async (): Promise<string> => {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  // Get count of orders today
  const count = await prisma.order.count({
    where: {
      orderNumber: {
        startsWith: `ORD-${year}${month}${day}`,
      },
    },
  });

  const sequence = String(count + 1).padStart(4, '0');
  return `ORD-${year}${month}${day}-${sequence}`;
};

// Create order
router.post('/', async (req: Request, res: Response, next) => {
  try {
    const validated = createOrderSchema.parse(req.body);

    // Check customer exists
    let customer;
    if (validated.isGuest) {
      // Create guest customer
      customer = await prisma.customer.create({
        data: {
          email: validated.customerEmail!,
          isGuest: true,
        },
      });
    } else {
      customer = await prisma.customer.findUnique({
        where: { id: validated.customerId },
      });

      if (!customer) {
        throw new AppError('Customer not found', 404);
      }
    }

    // Calculate order totals
    let subtotal = 0;
    const items = validated.items.map(item => {
      const totalPrice = item.quantity * item.unitPrice;
      subtotal += totalPrice;
      return {
        ...item,
        totalPrice,
      };
    });

    // Validate and apply coupon code
    let discount = 0;
    if (validated.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: validated.couponCode.toUpperCase() },
      });

      if (!coupon || !coupon.isActive) {
        throw new AppError('Invalid or inactive coupon code', 400);
      }

      // Check coupon validity
      const now = new Date();
      if (coupon.validFrom > now || (coupon.validUntil && coupon.validUntil < now)) {
        throw new AppError('Coupon code has expired', 400);
      }

      if (coupon.usedCount >= (coupon.maxUses || Infinity)) {
        throw new AppError('Coupon code has reached maximum uses', 400);
      }

      if (parseFloat(coupon.minAmount.toString()) > subtotal) {
        throw new AppError(
          `Minimum order amount of $${coupon.minAmount} required for this coupon`,
          400
        );
      }

      // Check if coupon is for first-time customers only
      if (coupon.firstTimeOnly) {
        const previousOrders = await prisma.order.count({
          where: { customerId: customer.id },
        });

        if (previousOrders > 0) {
          throw new AppError('Coupon code is valid for first-time customers only', 400);
        }
      }

      // Calculate discount
      if (coupon.type === 'PERCENTAGE') {
        discount = subtotal * (parseFloat(coupon.value.toString()) / 100);
      } else if (coupon.type === 'FIXED_AMOUNT') {
        discount = parseFloat(coupon.value.toString());
      } else if (coupon.type === 'FREE_SHIPPING') {
        discount = validated.shippingCost;
      }

      // Ensure discount doesn't exceed subtotal
      discount = Math.min(discount, subtotal);

      // Increment coupon usage
      await prisma.coupon.update({
        where: { id: coupon.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Calculate tax
    const taxCalculation = await calculateTax({
      country: validated.shippingAddress.country,
      state: validated.shippingAddress.state,
      postalCode: validated.shippingAddress.postalCode,
      amount: subtotal - discount,
      currency: validated.currency,
      isB2B: !customer.isGuest && !!customer.company,
      taxId: validated.taxId,
    });

    const tax = taxCalculation.taxAmount;

    // Calculate total
    const total = subtotal - discount + tax + validated.shippingCost;

    // Generate order number
    const orderNumber = await generateOrderNumber();

    // Create order
    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        currency: validated.currency,
        subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
        shipping: new Prisma.Decimal(validated.shippingCost.toFixed(2)),
        tax: new Prisma.Decimal(tax.toFixed(2)),
        discount: new Prisma.Decimal(discount.toFixed(2)),
        total: new Prisma.Decimal(total.toFixed(2)),
        status: 'PENDING',
        paymentStatus: 'PENDING',
        couponCode: validated.couponCode,
        notes: validated.notes,
        metadata: {
          shippingAddress: validated.shippingAddress,
          billingAddress: validated.billingAddress || validated.shippingAddress,
          taxInfo: taxCalculation,
          ...validated.metadata,
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        items: {
          create: items.map(item => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(item.unitPrice.toFixed(2)),
            totalPrice: new Prisma.Decimal(item.totalPrice.toFixed(2)),
            vendorId: item.vendorId,
          })),
        },
      },
      include: {
        items: true,
        customer: true,
      },
    });

    logger.info('Order created', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerId: customer.id,
      total,
    });

    res.status(201).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
});

// Get order by ID
router.get('/:orderId', async (req: Request, res: Response, next) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            company: true,
          },
        },
        items: true,
        paymentMethod: true,
        payments: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
        invoice: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
});

// Get order by order number
router.get('/number/:orderNumber', async (req: Request, res: Response, next) => {
  try {
    const { orderNumber } = req.params;

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
        items: true,
        invoice: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
});

// List customer orders
router.get('/customer/:customerId', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;
    const { status, page = '1', limit = '20' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = { customerId };
    if (status) {
      where.status = status as string;
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              pdfUrl: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      success: true,
      data: orders,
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

// Update order status
router.patch('/:orderId/status', async (req: Request, res: Response, next) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    if (!['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].includes(status)) {
      throw new AppError('Invalid order status', 400);
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        items: true,
        customer: true,
      },
    });

    logger.info('Order status updated', {
      orderId,
      orderNumber: order.orderNumber,
      status,
    });

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
});

// Cancel order
router.post('/:orderId/cancel', async (req: Request, res: Response, next) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Check if order can be cancelled
    if (['SHIPPED', 'DELIVERED', 'REFUNDED'].includes(order.status)) {
      throw new AppError('Order cannot be cancelled in current state', 400);
    }

    // If payment was captured, initiate refund
    if (order.paymentStatus === 'CAPTURED' && order.payments.length > 0) {
      // Refund logic would go here
      // For now, just mark as cancelled
      await prisma.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          metadata: {
            ...order.metadata,
            cancelledAt: new Date().toISOString(),
            cancellationReason: reason,
          },
        },
      });

      // In production, create refund through Stripe
      logger.info('Order cancelled with refund required', {
        orderId,
        orderNumber: order.orderNumber,
        reason,
      });
    } else {
      await prisma.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          metadata: {
            ...order.metadata,
            cancelledAt: new Date().toISOString(),
            cancellationReason: reason,
          },
        },
      });

      logger.info('Order cancelled', {
        orderId,
        orderNumber: order.orderNumber,
        reason,
      });
    }

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
      },
    });

    res.json({
      success: true,
      data: updatedOrder,
    });
  } catch (error) {
    next(error);
  }
});

// Get order summary for checkout
router.get('/:orderId/summary', async (req: Request, res: Response, next) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        subtotal: true,
        shipping: true,
        tax: true,
        discount: true,
        total: true,
        currency: true,
        status: true,
        paymentStatus: true,
        items: {
          select: {
            productName: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    res.json({
      success: true,
      data: {
        ...order,
        itemCount: order.items.length,
        itemQuantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
