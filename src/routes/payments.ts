import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../services/prisma.service';
import {
  createPaymentIntent,
  confirmPaymentIntent,
  createCustomer,
  attachPaymentMethod,
  getPaymentIntent,
  createRefund as stripeCreateRefund,
  createSetupIntent,
  listPaymentMethods,
} from '../services/stripe.service';
import { performFraudCheck } from '../services/fraud.service';
import invoiceService from '../services/invoice.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';
import { paymentLogger } from '../utils/logger';

const router = Router();

// Validation schemas
const createPaymentSchema = z.object({
  orderId: z.string().optional(),
  customerId: z.string().optional(),
  amount: z.number().positive(),
  currency: z.string().default('usd'),
  paymentMethodId: z.string().optional(),
  savePaymentMethod: z.boolean().default(false),
  customerEmail: z.string().email().optional(),
  customerName: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

const confirmPaymentSchema = z.object({
  paymentIntentId: z.string(),
  paymentMethodId: z.string(),
  clientSecret: z.string().optional(),
});

const refundPaymentSchema = z.object({
  paymentId: z.string(),
  amount: z.number().positive().optional(),
  reason: z.enum([
    'requested_by_customer',
    'duplicate',
    'fraudulent',
    'expired_authorization_card',
  ]).optional(),
});

const createSetupIntentSchema = z.object({
  customerId: z.string(),
});

// Create payment intent
router.post('/create', async (req: Request, res: Response, next) => {
  try {
    const validated = createPaymentSchema.parse(req.body);
    const idempotencyKey = uuidv4();

    // Check if this is a guest checkout or registered customer
    let customerId = validated.customerId;
    let stripeCustomerId: string | undefined;

    if (!customerId && !validated.customerEmail) {
      throw new AppError('Either customerId or customerEmail is required', 400);
    }

    // For guest checkout or new customer
    if (!customerId) {
      // Create a guest customer record
      const guestCustomer = await prisma.customer.create({
        data: {
          email: validated.customerEmail!,
          firstName: validated.customerName?.split(' ')[0],
          lastName: validated.customerName?.split(' ').slice(1).join(' '),
          isGuest: true,
        },
      });
      customerId = guestCustomer.id;
    } else {
      // Get customer info
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
      });

      if (!customer) {
        throw new AppError('Customer not found', 404);
      }

      // Create or get Stripe customer
      if (!customer.metadata?.stripeCustomerId) {
        const stripeCustomer = await createCustomer(
          customer.email,
          `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || undefined
        );

        await prisma.customer.update({
          where: { id: customerId },
          data: {
            metadata: { ...customer.metadata, stripeCustomerId: stripeCustomer.id },
          },
        });

        stripeCustomerId = stripeCustomer.id;
      } else {
        stripeCustomerId = customer.metadata.stripeCustomerId as string;
      }
    }

    // Perform fraud check
    const fraudResult = await performFraudCheck({
      customerId,
      amount: validated.amount,
      currency: validated.currency,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    // Block high-risk transactions
    if (fraudResult.action === 'BLOCKED') {
      throw new AppError(
        'Transaction declined due to security concerns. Please contact support.',
        403
      );
    }

    // Create payment intent
    const paymentIntent = await createPaymentIntent(
      validated.amount,
      validated.currency,
      stripeCustomerId,
      validated.paymentMethodId,
      {
        customerId,
        idempotencyKey,
        ...validated.metadata,
        ipAddress: req.ip,
        fraudScore: fraudResult.score.toString(),
        fraudReasons: fraudResult.reasons.join(','),
      },
      idempotencyKey
    );

    // If payment method was provided, create payment method record
    let paymentMethodId: string | undefined;
    if (validated.paymentMethodId) {
      const paymentMethod = await prisma.paymentMethod.create({
        data: {
          customerId,
          type: 'CREDIT_CARD', // Default, can be updated based on actual type
          providerId: validated.paymentMethodId,
          metadata: {
            idempotencyKey,
          },
        },
      });
      paymentMethodId = paymentMethod.id;
    }

    // Save payment record
    const payment = await prisma.payment.create({
      data: {
        orderId: validated.orderId,
        customerId,
        paymentMethodId,
        amount: new Prisma.Decimal(validated.amount.toString()),
        currency: validated.currency,
        status: 'PENDING',
        provider: 'STRIPE',
        providerId: paymentIntent.id,
        fraudCheck: true,
        fraudScore: fraudResult.score,
        fraudDetails: {
          reasons: fraudResult.reasons,
          level: fraudResult.level,
        },
        idempotencyKey,
        metadata: {
          clientSecret: paymentIntent.client_secret,
          ...validated.metadata,
        },
      },
    });

    paymentLogger.info('Payment intent created', {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      amount: validated.amount,
      currency: validated.currency,
      customerId,
    });

    res.json({
      success: true,
      data: {
        paymentId: payment.id,
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        status: paymentIntent.status,
        fraudCheck: {
          score: fraudResult.score,
          level: fraudResult.level,
          action: fraudResult.action,
          reasons: fraudResult.reasons.length > 0 ? fraudResult.reasons : undefined,
        },
        requiresAction: paymentIntent.status === 'requires_action',
        nextAction: paymentIntent.next_action,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Confirm payment
router.post('/confirm', async (req: Request, res: Response, next) => {
  try {
    const validated = confirmPaymentSchema.parse(req.body);

    // Get payment record
    const payment = await prisma.payment.findUnique({
      where: { providerId: validated.paymentIntentId },
      include: {
        order: true,
        customer: true,
      },
    });

    if (!payment) {
      throw new AppError('Payment not found', 404);
    }

    // Confirm payment intent
    const confirmedIntent = await confirmPaymentIntent(
      validated.paymentIntentId,
      validated.paymentMethodId,
      validated.clientSecret
    );

    // Update payment status
    let status: any = 'PENDING';
    if (confirmedIntent.status === 'succeeded') {
      status = 'CAPTURED';
    } else if (confirmedIntent.status === 'requires_payment_method') {
      status = 'FAILED';
    } else if (confirmedIntent.status === 'requires_action') {
      status = 'AUTHORIZED';
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status,
        providerId: confirmedIntent.charges?.data[0]?.id || validated.paymentIntentId,
      },
    });

    // Update order payment status if applicable
    if (payment.orderId && status === 'CAPTURED') {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: 'CAPTURED',
          status: 'CONFIRMED',
        },
      });

      // Generate and send invoice
      const invoice = await invoiceService.createInvoiceFromOrder(payment.orderId);
      await invoiceService.saveInvoicePDF(invoice.id);
      await invoiceService.sendInvoiceEmail(invoice.id);

      logger.info('Order confirmed and invoice generated', {
        orderId: payment.orderId,
        invoiceId: invoice.id,
        paymentId: payment.id,
      });
    }

    paymentLogger.info('Payment confirmed', {
      paymentId: payment.id,
      paymentIntentId: validated.paymentIntentId,
      status,
    });

    res.json({
      success: true,
      data: {
        paymentId: payment.id,
        status,
        paymentIntentStatus: confirmedIntent.status,
        nextAction: confirmedIntent.next_action,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get payment details
router.get('/:paymentId', async (req: Request, res: Response, next) => {
  try {
    const { paymentId } = req.params;

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            items: true,
          },
        },
        customer: true,
        paymentMethod: true,
        refunds: true,
      },
    });

    if (!payment) {
      throw new AppError('Payment not found', 404);
    }

    res.json({
      success: true,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
});

// List payments
router.get('/', async (req: Request, res: Response, next) => {
  try {
    const { customerId, status, page = '1', limit = '20' } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {};
    if (customerId) where.customerId = customerId as string;
    if (status) where.status = status as string;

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
            },
          },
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

// Create refund
router.post('/refund', async (req: Request, res: Response, next) => {
  try {
    const validated = refundPaymentSchema.parse(req.body);

    // Get payment
    const payment = await prisma.payment.findUnique({
      where: { id: validated.paymentId },
      include: {
        order: true,
      },
    });

    if (!payment) {
      throw new AppError('Payment not found', 404);
    }

    if (payment.status !== 'CAPTURED') {
      throw new AppError('Only captured payments can be refunded', 400);
    }

    // Calculate refund amount
    const refundAmount = validated.amount
      ? validated.amount
      : parseFloat(payment.amount.toString());

    if (refundAmount > parseFloat(payment.amount.toString())) {
      throw new AppError('Refund amount cannot exceed payment amount', 400);
    }

    // Create Stripe refund
    const stripeRefund = await stripeCreateRefund(
      payment.providerId!,
      refundAmount,
      validated.reason,
      { refundedBy: 'system' }
    );

    // Create refund record
    const refund = await prisma.refund.create({
      data: {
        paymentId: payment.id,
        amount: new Prisma.Decimal(refundAmount.toString()),
        reason: validated.reason || 'REQUESTED_BY_CUSTOMER',
        status: 'PENDING',
        providerId: stripeRefund.id,
      },
    });

    // Update payment status if full refund
    if (refundAmount === parseFloat(payment.amount.toString())) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED' },
      });

      // Update order status
      if (payment.orderId) {
        await prisma.order.update({
          where: { id: payment.orderId },
          data: { status: 'REFUNDED' },
        });
      }
    } else {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'PARTIALLY_REFUNDED' },
      });
    }

    // Update refund status based on Stripe response
    let refundStatus: any = 'PENDING';
    if (stripeRefund.status === 'succeeded') {
      refundStatus = 'COMPLETED';
    } else if (stripeRefund.status === 'failed') {
      refundStatus = 'FAILED';
    }

    await prisma.refund.update({
      where: { id: refund.id },
      data: {
        status: refundStatus,
        processedAt: stripeRefund.status === 'succeeded' ? new Date() : null,
      },
    });

    paymentLogger.info('Refund created', {
      refundId: refund.id,
      paymentId: payment.id,
      amount: refundAmount,
      status: refundStatus,
    });

    res.json({
      success: true,
      data: {
        refundId: refund.id,
        paymentId: payment.id,
        amount: refundAmount,
        status: refundStatus,
        createdAt: refund.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Create setup intent (for saving payment methods)
router.post('/setup-intent', async (req: Request, res: Response, next) => {
  try {
    const validated = createSetupIntentSchema.parse(req.body);

    // Get customer
    const customer = await prisma.customer.findUnique({
      where: { id: validated.customerId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    // Get or create Stripe customer
    let stripeCustomerId = customer.metadata?.stripeCustomerId as string;
    if (!stripeCustomerId) {
      const stripeCustomer = await createCustomer(
        customer.email,
        `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || undefined
      );

      await prisma.customer.update({
        where: { id: customer.id },
        data: {
          metadata: { ...customer.metadata, stripeCustomerId: stripeCustomer.id },
        },
      });

      stripeCustomerId = stripeCustomer.id;
    }

    // Create setup intent
    const setupIntent = await createSetupIntent(stripeCustomerId);

    res.json({
      success: true,
      data: {
        setupIntentId: setupIntent.id,
        clientSecret: setupIntent.client_secret,
      },
    });
  } catch (error) {
    next(error);
  }
});

// List saved payment methods for customer
router.get('/methods/:customerId', async (req: Request, res: Response, next) => {
  try {
    const { customerId } = req.params;

    // Get customer
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    const stripeCustomerId = customer.metadata?.stripeCustomerId as string;
    if (!stripeCustomerId) {
      return res.json({
        success: true,
        data: [],
      });
    }

    // Get payment methods from Stripe
    const paymentMethods = await listPaymentMethods(stripeCustomerId);

    // Get saved cards from database
    const savedCards = await prisma.savedCard.findMany({
      where: { customerId },
      orderBy: { isDefault: 'desc' },
    });

    res.json({
      success: true,
      data: {
        stripePaymentMethods: paymentMethods.data.map(pm => ({
          id: pm.id,
          type: pm.type,
          card: {
            brand: pm.card?.brand,
            last4: pm.card?.last4,
            expiryMonth: pm.card?.exp_month,
            expiryYear: pm.card?.exp_year,
          },
        })),
        savedCards,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
