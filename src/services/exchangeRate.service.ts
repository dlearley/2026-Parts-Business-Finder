import { PrismaClient } from '@prisma/client';
import { getExchangeRates as getStripeRates } from './stripe.service';
import logger from '../utils/logger';

const prisma = new PrismaClient();

interface ExchangeRate {
  fromCurrency: string;
  toCurrency: string;
  rate: number;
}

// Cache duration in milliseconds (1 hour)
const CACHE_DURATION = 60 * 60 * 1000;

// Get exchange rate
export const getExchangeRate = async (
  fromCurrency: string,
  toCurrency: string
): Promise<number> => {
  try {
    // Normalize currency codes
    fromCurrency = fromCurrency.toUpperCase();
    toCurrency = toCurrency.toUpperCase();

    // Same currency
    if (fromCurrency === toCurrency) {
      return 1;
    }

    // Try to get from database first
    const cachedRate = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrency,
        toCurrency,
        validUntil: {
          gt: new Date(),
        },
      },
      orderBy: {
        validFrom: 'desc',
      },
    });

    if (cachedRate) {
      return parseFloat(cachedRate.rate.toString());
    }

    // Fetch from Stripe
    const stripeRates = await getStripeRates(fromCurrency);
    const rate = stripeRates[toCurrency.toUpperCase()];

    if (!rate) {
      throw new Error(`Exchange rate from ${fromCurrency} to ${toCurrency} not available`);
    }

    // Cache the rate
    await cacheExchangeRate(fromCurrency, toCurrency, rate);

    logger.info('Exchange rate fetched and cached', {
      fromCurrency,
      toCurrency,
      rate,
    });

    return rate;
  } catch (error: any) {
    logger.error('Failed to get exchange rate', {
      fromCurrency,
      toCurrency,
      error: error.message,
    });

    // Fallback: try to get most recent cached rate even if expired
    try {
      const fallbackRate = await prisma.exchangeRate.findFirst({
        where: {
          fromCurrency,
          toCurrency,
        },
        orderBy: {
          validFrom: 'desc',
        },
      });

      if (fallbackRate) {
        logger.warn('Using fallback expired exchange rate', {
          fromCurrency,
          toCurrency,
          rate: fallbackRate.rate,
        });
        return parseFloat(fallbackRate.rate.toString());
      }
    } catch (fallbackError) {
      // Ignore fallback error
    }

    throw error;
  }
};

// Cache exchange rate in database
export const cacheExchangeRate = async (
  fromCurrency: string,
  toCurrency: string,
  rate: number
): Promise<void> => {
  try {
    const validUntil = new Date(Date.now() + CACHE_DURATION);

    await prisma.exchangeRate.create({
      data: {
        fromCurrency,
        toCurrency,
        rate,
        validFrom: new Date(),
        validUntil,
        source: 'stripe',
      },
    });
  } catch (error: any) {
    logger.error('Failed to cache exchange rate', {
      fromCurrency,
      toCurrency,
      rate,
      error: error.message,
    });
  }
};

// Convert amount between currencies
export const convertCurrency = async (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  round: boolean = true
): Promise<number> => {
  try {
    const rate = await getExchangeRate(fromCurrency, toCurrency);
    const converted = amount * rate;

    return round ? Math.round(converted * 100) / 100 : converted;
  } catch (error: any) {
    logger.error('Failed to convert currency', {
      amount,
      fromCurrency,
      toCurrency,
      error: error.message,
    });
    throw error;
  }
};

// Get all supported currencies
export const getSupportedCurrencies = async (): Promise<string[]> => {
  const supportedCurrencies = [
    'USD', // US Dollar
    'EUR', // Euro
    'GBP', // British Pound
    'JPY', // Japanese Yen
    'CAD', // Canadian Dollar
    'AUD', // Australian Dollar
    'CHF', // Swiss Franc
    'CNY', // Chinese Yuan
    'INR', // Indian Rupee
    'MXN', // Mexican Peso
    'BRL', // Brazilian Real
    'SEK', // Swedish Krona
    'NOK', // Norwegian Krone
    'DKK', // Danish Krone
    'SGD', // Singapore Dollar
    'HKD', // Hong Kong Dollar
    'KRW', // South Korean Won
    'PLN', // Polish Złoty
    'THB', // Thai Baht
    'IDR', // Indonesian Rupiah
    'MYR', // Malaysian Ringgit
    'PHP', // Philippine Peso
    'VND', // Vietnamese Dong
    'ZAR', // South African Rand
    'TRY', // Turkish Lira
    'RUB', // Russian Ruble
  ];

  return supportedCurrencies;
};

// Refresh exchange rates for all supported currencies
export const refreshExchangeRates = async (baseCurrency: string = 'USD'): Promise<void> => {
  try {
    logger.info('Refreshing exchange rates', { baseCurrency });

    const supportedCurrencies = await getSupportedCurrencies();
    const stripeRates = await getStripeRates(baseCurrency);

    const cachePromises = supportedCurrencies
      .filter(currency => currency !== baseCurrency)
      .map(currency => {
        const rate = stripeRates[currency];
        if (rate) {
          return cacheExchangeRate(baseCurrency, currency, rate);
        }
        return Promise.resolve();
      });

    await Promise.all(cachePromises);

    logger.info('Exchange rates refreshed successfully', {
      baseCurrency,
      currencyCount: supportedCurrencies.length,
    });
  } catch (error: any) {
    logger.error('Failed to refresh exchange rates', {
      baseCurrency,
      error: error.message,
    });
    throw error;
  }
};

// Get historical exchange rate
export const getHistoricalExchangeRate = async (
  fromCurrency: string,
  toCurrency: string,
  date: Date
): Promise<number | null> => {
  try {
    const historicalRate = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrency,
        toCurrency,
        validFrom: {
          lte: date,
        },
        validUntil: {
          gte: date,
        },
      },
      orderBy: {
        validFrom: 'desc',
      },
    });

    return historicalRate ? parseFloat(historicalRate.rate.toString()) : null;
  } catch (error: any) {
    logger.error('Failed to get historical exchange rate', {
      fromCurrency,
      toCurrency,
      date,
      error: error.message,
    });
    return null;
  }
};

// Clean up old exchange rates
export const cleanupOldExchangeRates = async (daysToKeep: number = 30): Promise<number> => {
  try {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);

    const result = await prisma.exchangeRate.deleteMany({
      where: {
        validUntil: {
          lt: cutoffDate,
        },
      },
    });

    logger.info('Old exchange rates cleaned up', {
      count: result.count,
      cutoffDate,
    });

    return result.count;
  } catch (error: any) {
    logger.error('Failed to cleanup old exchange rates', {
      error: error.message,
    });
    return 0;
  }
};

export default {
  getExchangeRate,
  cacheExchangeRate,
  convertCurrency,
  getSupportedCurrencies,
  refreshExchangeRates,
  getHistoricalExchangeRate,
  cleanupOldExchangeRates,
};
