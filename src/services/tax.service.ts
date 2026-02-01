import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger';

const prisma = new PrismaClient();

interface TaxCalculationOptions {
  country: string;
  state?: string;
  postalCode?: string;
  amount: number;
  currency: string = 'USD';
  isB2B?: boolean;
  taxId?: string;
}

interface TaxResult {
  taxAmount: number;
  taxRate: number;
  taxName: string;
  taxType: string;
  taxableAmount: number;
}

// Calculate tax for an order
export const calculateTax = async (options: TaxCalculationOptions): Promise<TaxResult> => {
  try {
    const { country, state, postalCode, amount, currency, isB2B, taxId } = options;

    // Normalize country code
    const normalizedCountry = country.toUpperCase();

    // Check if customer is tax-exempt (B2B with valid tax ID)
    if (isB2B && taxId && isTaxExempt(normalizedCountry)) {
      logger.info('Customer is tax-exempt', { country: normalizedCountry, taxId });
      return {
        taxAmount: 0,
        taxRate: 0,
        taxName: 'Tax Exempt',
        taxType: 'VAT',
        taxableAmount: amount,
      };
    }

    // Get applicable tax rate
    const taxRate = await getTaxRate(normalizedCountry, state, postalCode);

    if (!taxRate) {
      // No tax found, return zero
      return {
        taxAmount: 0,
        taxRate: 0,
        taxName: 'No Tax',
        taxType: 'SALES',
        taxableAmount: amount,
      };
    }

    const taxAmount = amount * (parseFloat(taxRate.rate.toString()) / 100);

    logger.info('Tax calculated', {
      country: normalizedCountry,
      state,
      amount,
      taxRate: taxRate.rate,
      taxAmount,
      taxName: taxRate.name,
    });

    return {
      taxAmount: Math.round(taxAmount * 100) / 100,
      taxRate: parseFloat(taxRate.rate.toString()),
      taxName: taxRate.name,
      taxType: taxRate.type,
      taxableAmount: amount,
    };
  } catch (error: any) {
    logger.error('Failed to calculate tax', {
      options,
      error: error.message,
    });
    throw error;
  }
};

// Get tax rate for location
export const getTaxRate = async (
  country: string,
  state?: string,
  postalCode?: string
) => {
  try {
    // Try most specific match first (country + state + postal code)
    let taxRate;

    if (state && postalCode) {
      taxRate = await prisma.taxRate.findFirst({
        where: {
          country,
          state,
          postalCode,
          isActive: true,
        },
      });
    }

    // Try country + state
    if (!taxRate && state) {
      taxRate = await prisma.taxRate.findFirst({
        where: {
          country,
          state,
          isActive: true,
        },
      });
    }

    // Try country only
    if (!taxRate) {
      taxRate = await prisma.taxRate.findFirst({
        where: {
          country,
          isActive: true,
        },
      });
    }

    return taxRate;
  } catch (error: any) {
    logger.error('Failed to get tax rate', {
      country,
      state,
      postalCode,
      error: error.message,
    });
    return null;
  }
};

// Check if customer is tax-exempt (for VAT reverse charge)
const isTaxExempt = (country: string): boolean => {
  // EU VAT reverse charge applies for B2B transactions between EU countries
  const euCountries = [
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
    'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'
  ];

  return euCountries.includes(country);
};

// Seed default tax rates
export const seedDefaultTaxRates = async (): Promise<void> => {
  try {
    const defaultRates = [
      // US - State sales taxes (sample)
      { country: 'US', state: 'CA', rate: 8.25, name: 'California Sales Tax', type: 'SALES' },
      { country: 'US', state: 'NY', rate: 8.875, name: 'New York Sales Tax', type: 'SALES' },
      { country: 'US', state: 'TX', rate: 8.25, name: 'Texas Sales Tax', type: 'SALES' },
      { country: 'US', state: 'FL', rate: 7.0, name: 'Florida Sales Tax', type: 'SALES' },
      { country: 'US', state: 'IL', rate: 10.25, name: 'Illinois Sales Tax', type: 'SALES' },

      // EU - VAT rates
      { country: 'FR', rate: 20.0, name: 'TVA France', type: 'VAT' },
      { country: 'DE', rate: 19.0, name: 'MwSt Deutschland', type: 'VAT' },
      { country: 'IT', rate: 22.0, name: 'IVA Italia', type: 'VAT' },
      { country: 'ES', rate: 21.0, name: 'IVA España', type: 'VAT' },
      { country: 'GB', rate: 20.0, name: 'VAT United Kingdom', type: 'VAT' },
      { country: 'NL', rate: 21.0, name: 'BTW Nederland', type: 'VAT' },
      { country: 'BE', rate: 21.0, name: 'BTW België', type: 'VAT' },
      { country: 'AT', rate: 20.0, name: 'MwSt Österreich', type: 'VAT' },
      { country: 'PL', rate: 23.0, name: 'VAT Polska', type: 'VAT' },
      { country: 'SE', rate: 25.0, name: 'Moms Sverige', type: 'VAT' },

      // Canada - GST/HST
      { country: 'CA', rate: 5.0, name: 'GST Canada', type: 'GST' },
      { country: 'CA', state: 'ON', rate: 13.0, name: 'HST Ontario', type: 'HST' },
      { country: 'CA', state: 'QC', rate: 14.975, name: 'QST Quebec', type: 'GST' },
      { country: 'CA', state: 'BC', rate: 12.0, name: 'PST British Columbia', type: 'GST' },

      // Australia - GST
      { country: 'AU', rate: 10.0, name: 'GST Australia', type: 'GST' },

      // New Zealand - GST
      { country: 'NZ', rate: 15.0, name: 'GST New Zealand', type: 'GST' },

      // Japan - Consumption Tax
      { country: 'JP', rate: 10.0, name: 'Consumption Tax Japan', type: 'SALES' },

      // Singapore - GST
      { country: 'SG', rate: 9.0, name: 'GST Singapore', type: 'GST' },

      // South Africa - VAT
      { country: 'ZA', rate: 15.0, name: 'VAT South Africa', type: 'VAT' },
    ];

    for (const rate of defaultRates) {
      await prisma.taxRate.upsert({
        where: {
          country_state: {
            country: rate.country,
            state: rate.state || null,
          },
        },
        update: {},
        create: {
          country: rate.country,
          state: rate.state || null,
          rate: rate.rate,
          name: rate.name,
          type: rate.type as any,
          isActive: true,
        },
      });
    }

    logger.info('Default tax rates seeded successfully', {
      count: defaultRates.length,
    });
  } catch (error: any) {
    logger.error('Failed to seed default tax rates', {
      error: error.message,
    });
    throw error;
  }
};

// Add or update tax rate
export const upsertTaxRate = async (data: {
  country: string;
  state?: string;
  postalCode?: string;
  rate: number;
  name: string;
  type: string;
  isActive?: boolean;
}) => {
  try {
    const taxRate = await prisma.taxRate.upsert({
      where: {
        // Composite unique identifier (handled by application logic)
        id: '', // This will fail if record doesn't exist
      },
      update: {
        rate: data.rate,
        name: data.name,
        type: data.type as any,
        isActive: data.isActive ?? true,
      },
      create: {
        country: data.country,
        state: data.state,
        postalCode: data.postalCode,
        rate: data.rate,
        name: data.name,
        type: data.type as any,
        isActive: data.isActive ?? true,
      },
    });

    logger.info('Tax rate upserted', {
      country: data.country,
      state: data.state,
      rate: data.rate,
    });

    return taxRate;
  } catch (error: any) {
    // If upsert fails due to unique constraint, try create directly
    if (error.code === 'P2025') {
      const taxRate = await prisma.taxRate.create({
        data: {
          country: data.country,
          state: data.state,
          postalCode: data.postalCode,
          rate: data.rate,
          name: data.name,
          type: data.type as any,
          isActive: data.isActive ?? true,
        },
      });
      return taxRate;
    }
    throw error;
  }
};

// Validate tax ID (VAT number)
export const validateTaxId = async (country: string, taxId: string): Promise<boolean> => {
  try {
    // Basic validation: VAT ID format varies by country
    // This is a simplified validation - in production, use VIES or similar API

    const normalizedCountry = country.toUpperCase();
    const normalizedTaxId = taxId.toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (normalizedTaxId.length < 2) {
      return false;
    }

    // Check country code prefix
    const taxIdCountry = normalizedTaxId.substring(0, 2);

    // For EU countries, check VAT number format
    const euCountries = [
      'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
      'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'
    ];

    if (euCountries.includes(normalizedCountry)) {
      // VAT ID should start with country code
      if (!taxIdCountry.includes(normalizedCountry)) {
        return false;
      }

      // In production, validate against VIES API
      // For now, do basic length check
      return normalizedTaxId.length >= 8 && normalizedTaxId.length <= 15;
    }

    // US Tax ID (EIN)
    if (normalizedCountry === 'US') {
      return /^\d{2}-\d{7}$/.test(taxId) || /^\d{9}$/.test(normalizedTaxId);
    }

    // Canada BN
    if (normalizedCountry === 'CA') {
      return /^\d{2}-\d{4}-\d{4}$/.test(taxId) || /^\d{9}[A-Za-z0-9]{2}$/.test(normalizedTaxId);
    }

    // Default: accept if reasonable length
    return normalizedTaxId.length >= 5;
  } catch (error: any) {
    logger.error('Failed to validate tax ID', {
      country,
      taxId,
      error: error.message,
    });
    return false;
  }
};

export default {
  calculateTax,
  getTaxRate,
  seedDefaultTaxRates,
  upsertTaxRate,
  validateTaxId,
};
