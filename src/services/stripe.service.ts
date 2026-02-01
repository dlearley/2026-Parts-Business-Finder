import Stripe from 'stripe';
import logger from '../utils/logger';
import { paymentLogger } from '../utils/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: process.env.STRIPE_API_VERSION || '2024-01-27',
  typescript: true,
});

// Validate card number using Luhn algorithm
export const validateCardNumber = (cardNumber: string): boolean => {
  const cleaned = cardNumber.replace(/\D/g, '');
  if (cleaned.length < 13 || cleaned.length > 19) return false;

  let sum = 0;
  let isEven = false;

  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned.charAt(i), 10);

    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isEven = !isEven;
  }

  return sum % 10 === 0;
};

// Detect card brand
export const detectCardBrand = (cardNumber: string): string => {
  const cleaned = cardNumber.replace(/\D/g, '');

  const patterns = {
    visa: /^4/,
    mastercard: /^5[1-5]|^2[2-7]/,
    amex: /^3[47]/,
    discover: /^6(?:011|5)/,
    diners: /^3(?:0[0-5]|[68])/,
    jcb: /^(?:2131|1800|35)/,
    unionpay: /^62/,
  };

  for (const [brand, pattern] of Object.entries(patterns)) {
    if (pattern.test(cleaned)) {
      return brand.toUpperCase();
    }
  }

  return 'UNKNOWN';
};

// Create payment intent
export const createPaymentIntent = async (
  amount: number,
  currency: string = 'usd',
  customerId?: string,
  paymentMethodId?: string,
  metadata?: Record<string, string>,
  idempotencyKey?: string
): Promise<Stripe.PaymentIntent> => {
  try {
    const params: Stripe.PaymentIntentCreateParams = {
      amount: Math.round(amount * 100), // Convert to cents
      currency,
      metadata: metadata || {},
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never', // We'll handle the payment method separately
      },
    };

    if (customerId) {
      params.customer = customerId;
    }

    if (paymentMethodId) {
      params.payment_method = paymentMethodId;
      params.confirm = true;
      params.return_url = `${process.env.FRONTEND_URL}/checkout/return`;
    }

    if (idempotencyKey) {
      params.idempotency_key = idempotencyKey;
    }

    paymentLogger.info('Creating payment intent', {
      amount,
      currency,
      customerId,
      paymentMethodId,
      idempotencyKey,
    });

    const paymentIntent = await stripe.paymentIntents.create(params);

    paymentLogger.info('Payment intent created successfully', {
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
    });

    return paymentIntent;
  } catch (error: any) {
    paymentLogger.error('Failed to create payment intent', {
      error: error.message,
      type: error.type,
      code: error.code,
    });
    throw error;
  }
};

// Confirm payment intent
export const confirmPaymentIntent = async (
  paymentIntentId: string,
  paymentMethodId: string,
  clientSecret?: string
): Promise<Stripe.PaymentIntent> => {
  try {
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId, {
      payment_method: paymentMethodId,
      ...(clientSecret && { client_secret: clientSecret }),
    });

    paymentLogger.info('Payment intent confirmed', {
      paymentIntentId,
      status: paymentIntent.status,
    });

    return paymentIntent;
  } catch (error: any) {
    paymentLogger.error('Failed to confirm payment intent', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

// Capture payment
export const capturePayment = async (
  paymentIntentId: string,
  amountToCapture?: number
): Promise<Stripe.PaymentIntent> => {
  try {
    const params: Stripe.PaymentIntentCaptureParams = {};

    if (amountToCapture) {
      params.amount_to_capture = Math.round(amountToCapture * 100);
    }

    const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId, params);

    paymentLogger.info('Payment captured successfully', {
      paymentIntentId,
      capturedAmount: paymentIntent.amount_captured,
    });

    return paymentIntent;
  } catch (error: any) {
    paymentLogger.error('Failed to capture payment', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

// Create refund
export const createRefund = async (
  paymentIntentId: string,
  amount?: number,
  reason?: string,
  metadata?: Record<string, string>
): Promise<Stripe.Refund> => {
  try {
    const params: Stripe.RefundCreateParams = {
      payment_intent: paymentIntentId,
      metadata: metadata || {},
    };

    if (amount) {
      params.amount = Math.round(amount * 100);
    }

    if (reason) {
      params.reason = reason as Stripe.RefundCreateParams.Reason;
    }

    paymentLogger.info('Creating refund', {
      paymentIntentId,
      amount,
      reason,
    });

    const refund = await stripe.refunds.create(params);

    paymentLogger.info('Refund created successfully', {
      refundId: refund.id,
      amount: refund.amount,
      status: refund.status,
    });

    return refund;
  } catch (error: any) {
    paymentLogger.error('Failed to create refund', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

// Retrieve payment intent
export const getPaymentIntent = async (paymentIntentId: string): Promise<Stripe.PaymentIntent> => {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    return paymentIntent;
  } catch (error: any) {
    paymentLogger.error('Failed to retrieve payment intent', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

// Create customer
export const createCustomer = async (
  email: string,
  name?: string,
  metadata?: Record<string, string>
): Promise<Stripe.Customer> => {
  try {
    const customer = await stripe.customers.create({
      email,
      name,
      metadata: metadata || {},
    });

    logger.info('Stripe customer created', {
      customerId: customer.id,
      email,
    });

    return customer;
  } catch (error: any) {
    logger.error('Failed to create Stripe customer', {
      email,
      error: error.message,
    });
    throw error;
  }
};

// Attach payment method to customer
export const attachPaymentMethod = async (
  paymentMethodId: string,
  customerId: string
): Promise<Stripe.PaymentMethod> => {
  try {
    const paymentMethod = await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customerId,
    });

    logger.info('Payment method attached to customer', {
      paymentMethodId,
      customerId,
    });

    return paymentMethod;
  } catch (error: any) {
    logger.error('Failed to attach payment method', {
      paymentMethodId,
      customerId,
      error: error.message,
    });
    throw error;
  }
};

// List customer payment methods
export const listPaymentMethods = async (
  customerId: string,
  type: Stripe.PaymentMethodType = 'card'
): Promise<Stripe.ApiList<Stripe.PaymentMethod>> => {
  try {
    const paymentMethods = await stripe.customers.listPaymentMethods(
      customerId,
      { type }
    );
    return paymentMethods;
  } catch (error: any) {
    logger.error('Failed to list payment methods', {
      customerId,
      error: error.message,
    });
    throw error;
  }
};

// Setup intent for saving payment methods
export const createSetupIntent = async (
  customerId: string,
  metadata?: Record<string, string>
): Promise<Stripe.SetupIntent> => {
  try {
    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      metadata: metadata || {},
    });

    return setupIntent;
  } catch (error: any) {
    logger.error('Failed to create setup intent', {
      customerId,
      error: error.message,
    });
    throw error;
  }
};

// Get exchange rates from Stripe
export const getExchangeRates = async (baseCurrency: string = 'usd'): Promise<any> => {
  try {
    const rates = await stripe.exchangeRates.list({ limit: 100 });
    const rateMap: Record<string, number> = {};

    rates.data.forEach((rate: any) => {
      if (rate.base_currency === baseCurrency || !rate.base_currency) {
        rateMap[rate.currency] = rate.rate;
      }
    });

    return rateMap;
  } catch (error: any) {
    logger.error('Failed to get exchange rates', {
      baseCurrency,
      error: error.message,
    });
    throw error;
  }
};

// Create subscription
export const createSubscription = async (
  customerId: string,
  priceId: string,
  paymentMethodId?: string,
  metadata?: Record<string, string>
): Promise<Stripe.Subscription> => {
  try {
    const params: Stripe.SubscriptionCreateParams = {
      customer: customerId,
      items: [{ price: priceId }],
      metadata: metadata || {},
    };

    if (paymentMethodId) {
      params.default_payment_method = paymentMethodId;
    }

    const subscription = await stripe.subscriptions.create(params);

    paymentLogger.info('Subscription created', {
      subscriptionId: subscription.id,
      customerId,
      priceId,
      status: subscription.status,
    });

    return subscription;
  } catch (error: any) {
    paymentLogger.error('Failed to create subscription', {
      customerId,
      priceId,
      error: error.message,
    });
    throw error;
  }
};

// Cancel subscription
export const cancelSubscription = async (
  subscriptionId: string,
  cancelAtPeriodEnd: boolean = true
): Promise<Stripe.Subscription> => {
  try {
    let subscription;

    if (cancelAtPeriodEnd) {
      subscription = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    } else {
      subscription = await stripe.subscriptions.cancel(subscriptionId);
    }

    paymentLogger.info('Subscription cancelled', {
      subscriptionId,
      cancelAtPeriodEnd,
      status: subscription.status,
    });

    return subscription;
  } catch (error: any) {
    paymentLogger.error('Failed to cancel subscription', {
      subscriptionId,
      error: error.message,
    });
    throw error;
  }
};

// Verify webhook signature
export const verifyWebhookSignature = (
  payload: string | Buffer,
  signature: string,
  secret: string
): Stripe.Event => {
  try {
    const event = stripe.webhooks.constructEvent(payload, signature, secret);
    return event;
  } catch (error: any) {
    paymentLogger.error('Webhook signature verification failed', {
      error: error.message,
    });
    throw error;
  }
};

// Calculate tax using Stripe Tax (if enabled)
export const calculateTax = async (
  paymentIntentId: string,
  customerDetails: {
    address?: {
      line1: string;
      city: string;
      state: string;
      postal_code: string;
      country: string;
    };
    email?: string;
    name?: string;
  }
): Promise<Stripe.PaymentIntent> => {
  try {
    const paymentIntent = await stripe.paymentIntents.calculateTax(paymentIntentId, {
      customer_details: customerDetails,
    });

    return paymentIntent;
  } catch (error: any) {
    logger.error('Failed to calculate tax', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

// Get fraud risk assessment
export const getFraudRisk = async (
  paymentIntentId: string
): Promise<Stripe.RiskReview> => {
  try {
    const riskReview = await stripe.riskReviews.list({ payment_intent: paymentIntentId });
    return riskReview.data[0];
  } catch (error: any) {
    logger.error('Failed to get fraud risk assessment', {
      paymentIntentId,
      error: error.message,
    });
    throw error;
  }
};

export default stripe;
