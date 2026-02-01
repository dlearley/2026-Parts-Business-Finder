import { PrismaClient } from '@prisma/client';
import { fraudLogger } from '../utils/logger';
import { FraudLevel, FraudAction } from '@prisma/client';

const prisma = new PrismaClient();

interface FraudCheckOptions {
  orderId?: string;
  paymentId?: string;
  customerId?: string;
  ipAddress?: string;
  userAgent?: string;
  amount?: number;
  currency?: string;
  email?: string;
  shippingAddress?: {
    city: string;
    state: string;
    country: string;
    postalCode: string;
  };
}

interface FraudResult {
  score: number;
  level: FraudLevel;
  reasons: string[];
  action: FraudAction;
}

// Thresholds for fraud detection
const FRAUD_THRESHOLDS = {
  LOW: 30,
  MEDIUM: 50,
  HIGH: 70,
  CRITICAL: 85,
};

export const performFraudCheck = async (options: FraudCheckOptions): Promise<FraudResult> => {
  const {
    orderId,
    paymentId,
    customerId,
    ipAddress,
    userAgent,
    amount,
    currency,
    email,
    shippingAddress,
  } = options;

  let score = 0;
  const reasons: string[] = [];

  try {
    // 1. Velocity check - multiple payments from same IP in short time
    if (ipAddress) {
      const recentPaymentsFromIP = await prisma.payment.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 15 * 60 * 1000), // Last 15 minutes
          },
          metadata: {
            path: ['ipAddress'],
            equals: ipAddress,
          },
        },
      });

      if (recentPaymentsFromIP > 3) {
        score += 30;
        reasons.push('High transaction velocity from IP address');
      } else if (recentPaymentsFromIP > 1) {
        score += 10;
        reasons.push('Multiple transactions from same IP');
      }
    }

    // 2. Large transaction amount check
    if (amount) {
      const avgTransactionAmount = await getAverageTransactionAmount();

      if (amount > avgTransactionAmount * 10) {
        score += 40;
        reasons.push('Transaction amount significantly above average');
      } else if (amount > avgTransactionAmount * 5) {
        score += 20;
        reasons.push('Transaction amount above average');
      }
    }

    // 3. New customer with high value order
    if (customerId && amount && amount > 500) {
      const customerOrderCount = await prisma.order.count({
        where: { customerId },
      });

      if (customerOrderCount === 0) {
        score += 25;
        reasons.push('First-time customer with high-value order');
      } else if (customerOrderCount < 3) {
        score += 10;
        reasons.push('New customer with high-value order');
      }
    }

    // 4. Geographic anomalies
    if (customerId && ipAddress && shippingAddress) {
      // Check if shipping address is in high-risk country
      const highRiskCountries = ['XX', 'YY']; // Add actual high-risk country codes
      if (highRiskCountries.includes(shippingAddress.country)) {
        score += 35;
        reasons.push('High-risk shipping country');
      }

      // Check for mismatched IP geolocation (simplified)
      // In production, use IP geolocation service
    }

    // 5. Email analysis
    if (email) {
      // Check for disposable email domains
      const disposableDomains = ['tempmail.com', 'throwaway.com']; // Add actual disposable domains
      const emailDomain = email.split('@')[1];

      if (disposableDomains.includes(emailDomain)) {
        score += 40;
        reasons.push('Disposable email address detected');
      }

      // Check for recently created email (if applicable)
    }

    // 6. Card testing detection
    if (customerId) {
      const failedPayments = await prisma.payment.count({
        where: {
          customerId,
          status: 'FAILED',
          createdAt: {
            gte: new Date(Date.now() - 60 * 60 * 1000), // Last hour
          },
        },
      });

      if (failedPayments > 5) {
        score += 50;
        reasons.push('Excessive failed payment attempts (potential card testing)');
      } else if (failedPayments > 2) {
        score += 20;
        reasons.push('Multiple failed payment attempts');
      }
    }

    // 7. Suspicious patterns in user agent
    if (userAgent) {
      const suspiciousPatterns = ['bot', 'crawler', 'spider', 'scraper'];
      const lowerUserAgent = userAgent.toLowerCase();

      if (suspiciousPatterns.some(pattern => lowerUserAgent.includes(pattern))) {
        score += 30;
        reasons.push('Suspicious user agent detected');
      }
    }

    // 8. Check against known fraud database (simplified)
    const isKnownFraudster = await checkKnownFraudster(email, ipAddress);
    if (isKnownFraudster) {
      score += 100;
      reasons.push('Known fraudulent entity detected');
    }

    // Determine fraud level and action
    let level: FraudLevel;
    let action: FraudAction;

    if (score >= FRAUD_THRESHOLDS.CRITICAL) {
      level = FraudLevel.CRITICAL;
      action = FraudAction.BLOCKED;
    } else if (score >= FRAUD_THRESHOLDS.HIGH) {
      level = FraudLevel.HIGH;
      action = FraudAction.MANUAL_REVIEW;
    } else if (score >= FRAUD_THRESHOLDS.MEDIUM) {
      level = FraudLevel.MEDIUM;
      action = score >= FRAUD_THRESHOLDS.HIGH - 10 ? FraudAction.MANUAL_REVIEW : FraudAction.CHALLENGED;
    } else if (score >= FRAUD_THRESHOLDS.LOW) {
      level = FraudLevel.LOW;
      action = FraudAction.ALLOWED;
    } else {
      level = FraudLevel.LOW;
      action = FraudAction.ALLOWED;
    }

    // Log fraud check result
    await logFraudCheck({
      orderId,
      paymentId,
      customerId,
      score,
      level,
      reasons,
      action,
      ipAddress,
      userAgent,
    });

    fraudLogger.info('Fraud check completed', {
      orderId,
      paymentId,
      customerId,
      score,
      level,
      action,
      reasons,
    });

    return { score, level, reasons, action };
  } catch (error: any) {
    fraudLogger.error('Error performing fraud check', {
      error: error.message,
      orderId,
      paymentId,
      customerId,
    });

    // Fail open - if fraud check fails, allow but flag for review
    return {
      score: 20,
      level: FraudLevel.LOW,
      reasons: ['Fraud check service error - manual review recommended'],
      action: FraudAction.CHALLENGED,
    };
  }
};

// Helper function to get average transaction amount
const getAverageTransactionAmount = async (): Promise<number> => {
  try {
    const result = await prisma.payment.aggregate({
      where: {
        status: 'CAPTURED',
        createdAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        },
      },
      _avg: {
        amount: true,
      },
    });

    return parseFloat(result._avg.amount?.toString() || '100');
  } catch (error) {
    return 100; // Default fallback
  }
};

// Helper function to check against known fraud database
const checkKnownFraudster = async (email?: string, ipAddress?: string): Promise<boolean> {
  try {
    // Check if email or IP has been flagged in past fraud incidents
    const fraudLog = await prisma.fraudLog.findFirst({
      where: {
        level: FraudLevel.CRITICAL,
        action: FraudAction.BLOCKED,
        createdAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        },
        OR: [
          email ? { metadata: { path: ['email'], string_contains: email } } : {},
          ipAddress ? { ipAddress } : {},
        ],
      },
    });

    return !!fraudLog;
  } catch (error) {
    return false;
  }
};

// Log fraud check result
const logFraudCheck = async (data: {
  orderId?: string;
  paymentId?: string;
  customerId?: string;
  score: number;
  level: FraudLevel;
  reasons: string[];
  action: FraudAction;
  ipAddress?: string;
  userAgent?: string;
}) => {
  try {
    await prisma.fraudLog.create({
      data: {
        orderId: data.orderId,
        paymentId: data.paymentId,
        customerId: data.customerId,
        score: data.score,
        level: data.level,
        reasons: data.reasons,
        actionTaken: data.action,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        metadata: {
          checkedAt: new Date().toISOString(),
        },
      },
    });
  } catch (error: any) {
    fraudLogger.error('Failed to log fraud check', { error: error.message });
  }
};

// Get fraud statistics
export const getFraudStatistics = async (days: number = 30) => {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  try {
    const [totalChecks, blocked, manualReview, allowed] = await Promise.all([
      prisma.fraudLog.count({
        where: { createdAt: { gte: startDate } },
      }),
      prisma.fraudLog.count({
        where: {
          createdAt: { gte: startDate },
          actionTaken: FraudAction.BLOCKED,
        },
      }),
      prisma.fraudLog.count({
        where: {
          createdAt: { gte: startDate },
          actionTaken: FraudAction.MANUAL_REVIEW,
        },
      }),
      prisma.fraudLog.count({
        where: {
          createdAt: { gte: startDate },
          actionTaken: FraudAction.ALLOWED,
        },
      }),
    ]);

    return {
      totalChecks,
      blocked,
      manualReview,
      allowed,
      blockRate: totalChecks > 0 ? (blocked / totalChecks) * 100 : 0,
      manualReviewRate: totalChecks > 0 ? (manualReview / totalChecks) * 100 : 0,
      allowRate: totalChecks > 0 ? (allowed / totalChecks) * 100 : 0,
    };
  } catch (error: any) {
    fraudLogger.error('Failed to get fraud statistics', { error: error.message });
    return null;
  }
};

// Whitelist customer (reduce fraud risk)
export const whitelistCustomer = async (customerId: string) => {
  try {
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        metadata: {
          isWhitelisted: true,
          whitelistedAt: new Date().toISOString(),
        },
      },
    });

    fraudLogger.info('Customer whitelisted', { customerId });
  } catch (error: any) {
    fraudLogger.error('Failed to whitelist customer', {
      customerId,
      error: error.message,
    });
    throw error;
  }
};

// Flag customer as high-risk
export const flagHighRiskCustomer = async (customerId: string, reason: string) => {
  try {
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        metadata: {
          isHighRisk: true,
          flaggedAt: new Date().toISOString(),
          flagReason: reason,
        },
      },
    });

    fraudLogger.warn('Customer flagged as high-risk', { customerId, reason });
  } catch (error: any) {
    fraudLogger.error('Failed to flag customer', {
      customerId,
      error: error.message,
    });
    throw error;
  }
};
