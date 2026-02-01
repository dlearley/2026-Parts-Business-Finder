import { Router, Request, Response } from 'express';
import { verifyWebhookSignature, getPaymentIntent } from '../services/stripe.service';
import prisma from '../services/prisma.service';
import invoiceService from '../services/invoice.service';
import { paymentLogger } from '../utils/logger';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// Stripe webhook handler
router.post('/stripe', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string;
  const payload = req.body;

  try {
    // Verify webhook signature
    const event = verifyWebhookSignature(
      payload,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || ''
    );

    // Log webhook event
    paymentLogger.info('Stripe webhook received', {
      eventId: event.id,
      eventType: event.type,
    });

    // Store webhook event for audit
    await prisma.webhookEvent.create({
      data: {
        provider: 'STRIPE',
        eventType: event.type,
        eventId: event.id,
        payload: event as any,
        processed: false,
      },
    });

    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded': {
        await handlePaymentIntentSucceeded(event.data.object as any);
        break;
      }

      case 'payment_intent.payment_failed': {
        await handlePaymentIntentFailed(event.data.object as any);
        break;
      }

      case 'payment_intent.canceled': {
        await handlePaymentIntentCanceled(event.data.object as any);
        break;
      }

      case 'charge.refunded': {
        await handleChargeRefunded(event.data.object as any);
        break;
      }

      case 'charge.dispute.created': {
        await handleChargeDisputeCreated(event.data.object as any);
        break;
      }

      case 'charge.dispute.updated': {
        await handleChargeDisputeUpdated(event.data.object as any);
        break;
      }

      case 'charge.dispute.closed': {
        await handleChargeDisputeClosed(event.data.object as any);
        break;
      }

      case 'customer.subscription.created': {
        await handleSubscriptionCreated(event.data.object as any);
        break;
      }

      case 'customer.subscription.updated': {
        await handleSubscriptionUpdated(event.data.object as any);
        break;
      }

      case 'customer.subscription.deleted': {
        await handleSubscriptionDeleted(event.data.object as any);
        break;
      }

      case 'invoice.payment_succeeded': {
        await handleInvoicePaymentSucceeded(event.data.object as any);
        break;
      }

      case 'invoice.payment_failed': {
        await handleInvoicePaymentFailed(event.data.object as any);
        break;
      }

      default: {
        paymentLogger.info('Unhandled webhook event type', {
          eventType: event.type,
          eventId: event.id,
        });
      }
    }

    // Mark webhook as processed
    await prisma.webhookEvent.updateMany({
      where: { eventId: event.id },
      data: { processed: true, processedAt: new Date() },
    });

    res.json({ received: true });
  } catch (error: any) {
    paymentLogger.error('Webhook processing failed', {
      error: error.message,
      eventId: req.body?.id,
    });

    // Still acknowledge receipt to prevent duplicate events
    if (error.type === 'StripeSignatureError') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
});

// Handle payment intent succeeded
async function handlePaymentIntentSucceeded(paymentIntent: any) {
  try {
    // Find payment by provider ID
    const payment = await prisma.payment.findUnique({
      where: { providerId: paymentIntent.id },
      include: { order: true },
    });

    if (!payment) {
      paymentLogger.warn('Payment not found for succeeded intent', {
        paymentIntentId: paymentIntent.id,
      });
      return;
    }

    // Update payment status
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'CAPTURED',
        providerId: paymentIntent.charges?.data[0]?.id || paymentIntent.id,
        metadata: {
          ...payment.metadata,
          chargeId: paymentIntent.charges?.data[0]?.id,
          capturedAt: new Date().toISOString(),
        },
      },
    });

    // Update order if applicable
    if (payment.order) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: 'CAPTURED',
          status: 'CONFIRMED',
        },
      });

      // Generate invoice
      try {
        const invoice = await invoiceService.createInvoiceFromOrder(payment.orderId!);
        await invoiceService.saveInvoicePDF(invoice.id);
        await invoiceService.sendInvoiceEmail(invoice.id);

        paymentLogger.info('Invoice generated for successful payment', {
          paymentId: payment.id,
          invoiceId: invoice.id,
          orderId: payment.orderId,
        });
      } catch (invoiceError: any) {
        paymentLogger.error('Failed to generate invoice', {
          paymentId: payment.id,
          orderId: payment.orderId,
          error: invoiceError.message,
        });
      }
    }

    paymentLogger.info('Payment succeeded', {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      amount: paymentIntent.amount,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle payment_intent.succeeded', {
      paymentIntentId: paymentIntent.id,
      error: error.message,
    });
  }
}

// Handle payment intent failed
async function handlePaymentIntentFailed(paymentIntent: any) {
  try {
    // Find payment by provider ID
    const payment = await prisma.payment.findUnique({
      where: { providerId: paymentIntent.id },
      include: { order: true },
    });

    if (!payment) {
      paymentLogger.warn('Payment not found for failed intent', {
        paymentIntentId: paymentIntent.id,
      });
      return;
    }

    // Update payment status
    const lastPaymentError = paymentIntent.last_payment_error;

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'FAILED',
        failureCode: lastPaymentError?.code,
        failureMessage: lastPaymentError?.message,
      },
    });

    // Update order status
    if (payment.order) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: 'FAILED',
          status: 'CANCELLED',
        },
      });
    }

    paymentLogger.info('Payment failed', {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      failureCode: lastPaymentError?.code,
      failureMessage: lastPaymentError?.message,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle payment_intent.payment_failed', {
      paymentIntentId: paymentIntent.id,
      error: error.message,
    });
  }
}

// Handle payment intent canceled
async function handlePaymentIntentCanceled(paymentIntent: any) {
  try {
    const payment = await prisma.payment.findUnique({
      where: { providerId: paymentIntent.id },
    });

    if (!payment) {
      return;
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'FAILED' },
    });

    paymentLogger.info('Payment canceled', {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle payment_intent.canceled', {
      paymentIntentId: paymentIntent.id,
      error: error.message,
    });
  }
}

// Handle charge refunded
async function handleChargeRefunded(charge: any) {
  try {
    // Find payment by charge ID
    const payment = await prisma.payment.findFirst({
      where: { providerId: charge.payment_intent || charge.id },
      include: { refunds: true },
    });

    if (!payment) {
      paymentLogger.warn('Payment not found for refunded charge', {
        chargeId: charge.id,
      });
      return;
    }

    // Check if refund already exists
    const existingRefund = await prisma.refund.findFirst({
      where: { providerId: charge.id },
    });

    if (existingRefund) {
      return;
    }

    // Create refund record
    const refundAmount = charge.amount_refunded / 100;
    const totalAmount = charge.amount / 100;

    await prisma.refund.create({
      data: {
        paymentId: payment.id,
        amount: new Prisma.Decimal(refundAmount.toString()),
        reason: 'REQUESTED_BY_CUSTOMER',
        status: 'COMPLETED',
        providerId: charge.id,
        processedAt: new Date(charge.created * 1000),
      },
    });

    // Update payment status
    const newStatus = refundAmount === totalAmount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: newStatus },
    });

    paymentLogger.info('Charge refunded', {
      paymentId: payment.id,
      chargeId: charge.id,
      refundAmount,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle charge.refunded', {
      chargeId: charge.id,
      error: error.message,
    });
  }
}

// Handle charge dispute created
async function handleChargeDisputeCreated(dispute: any) {
  try {
    // Create or update dispute record
    await prisma.dispute.upsert({
      where: { stripeDisputeId: dispute.id },
      update: {
        status: dispute.status.toUpperCase().replace(/-/g, '_'),
        amount: new Prisma.Decimal((dispute.amount / 100).toString()),
        evidenceRequiredBy: new Date(dispute.evidence_details.due_by * 1000),
      },
      create: {
        stripeDisputeId: dispute.id,
        paymentId: dispute.payment_intent,
        amount: new Prisma.Decimal((dispute.amount / 100).toString()),
        reason: dispute.reason,
        status: dispute.status.toUpperCase().replace(/-/g, '_'),
        evidenceRequiredBy: new Date(dispute.evidence_details.due_by * 1000),
      },
    });

    // Update payment status
    if (dispute.payment_intent) {
      await prisma.payment.updateMany({
        where: { providerId: dispute.payment_intent },
        data: { status: 'DISPUTED' },
      });

      await prisma.order.updateMany({
        where: { paymentIntentId: dispute.payment_intent },
        data: { paymentStatus: 'DISPUTED' },
      });
    }

    paymentLogger.warn('Dispute created', {
      disputeId: dispute.id,
      paymentIntentId: dispute.payment_intent,
      amount: dispute.amount,
      reason: dispute.reason,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle charge.dispute.created', {
      disputeId: dispute.id,
      error: error.message,
    });
  }
}

// Handle charge dispute updated
async function handleChargeDisputeUpdated(dispute: any) {
  try {
    await prisma.dispute.update({
      where: { stripeDisputeId: dispute.id },
      data: {
        status: dispute.status.toUpperCase().replace(/-/g, '_'),
        evidenceRequiredBy: dispute.evidence_details?.due_by
          ? new Date(dispute.evidence_details.due_by * 1000)
          : undefined,
        isWon: dispute.status === 'won',
      },
    });

    paymentLogger.info('Dispute updated', {
      disputeId: dispute.id,
      status: dispute.status,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle charge.dispute.updated', {
      disputeId: dispute.id,
      error: error.message,
    });
  }
}

// Handle charge dispute closed
async function handleChargeDisputeClosed(dispute: any) {
  try {
    await prisma.dispute.update({
      where: { stripeDisputeId: dispute.id },
      data: {
        status: dispute.status.toUpperCase().replace(/-/g, '_'),
        isWon: dispute.status === 'won',
      },
    });

    paymentLogger.info('Dispute closed', {
      disputeId: dispute.id,
      status: dispute.status,
      isWon: dispute.status === 'won',
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle charge.dispute.closed', {
      disputeId: dispute.id,
      error: error.message,
    });
  }
}

// Handle subscription created
async function handleSubscriptionCreated(subscription: any) {
  try {
    await prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      update: {
        status: subscription.status.toUpperCase(),
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
      create: {
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: subscription.customer,
        stripePriceId: subscription.items.data[0]?.price?.id,
        name: 'Subscription',
        amount: new Prisma.Decimal((subscription.items.data[0]?.price?.unit_amount / 100 || 0).toString()),
        currency: subscription.items.data[0]?.price?.currency || 'usd',
        interval: subscription.items.data[0]?.price?.recurring?.interval?.toUpperCase() || 'MONTHLY',
        status: subscription.status.toUpperCase(),
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });

    paymentLogger.info('Subscription created', {
      subscriptionId: subscription.id,
      customerId: subscription.customer,
      status: subscription.status,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle customer.subscription.created', {
      subscriptionId: subscription.id,
      error: error.message,
    });
  }
}

// Handle subscription updated
async function handleSubscriptionUpdated(subscription: any) {
  try {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status.toUpperCase(),
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        cancelledAt: subscription.canceled_at
          ? new Date(subscription.canceled_at * 1000)
          : null,
      },
    });

    paymentLogger.info('Subscription updated', {
      subscriptionId: subscription.id,
      status: subscription.status,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle customer.subscription.updated', {
      subscriptionId: subscription.id,
      error: error.message,
    });
  }
}

// Handle subscription deleted
async function handleSubscriptionDeleted(subscription: any) {
  try {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    paymentLogger.info('Subscription deleted', {
      subscriptionId: subscription.id,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle customer.subscription.deleted', {
      subscriptionId: subscription.id,
      error: error.message,
    });
  }
}

// Handle invoice payment succeeded (for subscriptions)
async function handleInvoicePaymentSucceeded(invoice: any) {
  try {
    paymentLogger.info('Subscription invoice payment succeeded', {
      invoiceId: invoice.id,
      subscriptionId: invoice.subscription,
      amount: invoice.amount_paid,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle invoice.payment_succeeded', {
      invoiceId: invoice.id,
      error: error.message,
    });
  }
}

// Handle invoice payment failed
async function handleInvoicePaymentFailed(invoice: any) {
  try {
    // Update subscription status
    if (invoice.subscription) {
      await prisma.subscription.updateMany({
        where: { stripeSubscriptionId: invoice.subscription },
        data: { status: 'PAST_DUE' },
      });
    }

    paymentLogger.warn('Subscription invoice payment failed', {
      invoiceId: invoice.id,
      subscriptionId: invoice.subscription,
      amountDue: invoice.amount_due,
      attemptCount: invoice.attempt_count,
    });
  } catch (error: any) {
    paymentLogger.error('Failed to handle invoice.payment_failed', {
      invoiceId: invoice.id,
      error: error.message,
    });
  }
}

export default router;
