import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { seedDefaultTaxRates } from '../src/services/tax';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Seed payment settings
  console.log('📋 Seeding payment settings...');
  await prisma.paymentSettings.createMany({
    data: [
      {
        key: 'payment_gateway',
        value: 'stripe',
        description: 'Primary payment gateway',
        category: 'general',
        isActive: true,
      },
      {
        key: 'capture_method',
        value: 'automatic',
        description: 'Payment capture method',
        category: 'general',
        isActive: true,
      },
      {
        key: 'minimum_payment_amount',
        value: '0.50',
        description: 'Minimum payment amount in USD',
        category: 'limits',
        isActive: true,
      },
      {
        key: 'maximum_payment_amount',
        value: '999999.99',
        description: 'Maximum payment amount in USD',
        category: 'limits',
        isActive: true,
      },
      {
        key: 'refund_window_days',
        value: '30',
        description: 'Number of days customers can request refunds',
        category: 'refunds',
        isActive: true,
      },
      {
        key: 'auto_capture_enabled',
        value: 'true',
        description: 'Automatically capture payments',
        category: 'general',
        isActive: true,
      },
      {
        key: 'fraud_detection_enabled',
        value: 'true',
        description: 'Enable fraud detection',
        category: 'security',
        isActive: true,
      },
      {
        key: 'three_d_secure_enabled',
        value: 'true',
        description: 'Enable 3D Secure verification',
        category: 'security',
        isActive: true,
      },
    ],
    skipDuplicates: true,
  });

  // Seed default tax rates
  console.log('🏛️  Seeding tax rates...');
  await seedDefaultTaxRates();

  // Seed sample coupons
  console.log('🎟️  Seeding sample coupons...');
  await prisma.coupon.createMany({
    data: [
      {
        code: 'WELCOME10',
        description: 'Welcome discount for new customers',
        type: 'PERCENTAGE',
        value: 10.00,
        currency: 'USD',
        minAmount: 50.00,
        maxUses: 1000,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        firstTimeOnly: true,
        isActive: true,
      },
      {
        code: 'FREESHIP',
        description: 'Free shipping on orders over $100',
        type: 'FREE_SHIPPING',
        value: 0,
        currency: 'USD',
        minAmount: 100.00,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000), // 6 months
        isActive: true,
      },
      {
        code: 'SAVE20',
        description: '20% off everything',
        type: 'PERCENTAGE',
        value: 20.00,
        currency: 'USD',
        minAmount: 100.00,
        maxUses: 500,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        isActive: true,
      },
      {
        code: 'FLAT5',
        description: '$5 off your order',
        type: 'FIXED_AMOUNT',
        value: 5.00,
        currency: 'USD',
        minAmount: 25.00,
        maxUses: 2000,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
        isActive: true,
      },
    ],
    skipDuplicates: true,
  });

  // Seed admin user
  console.log('👤 Creating admin user...');
  const adminPassword = await hash('admin123', 10);
  await prisma.customer.upsert({
    where: { email: 'admin@partsbusinessfinder.com' },
    update: {},
    create: {
      email: 'admin@partsbusinessfinder.com',
      passwordHash: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      company: 'Parts Business Finder',
      isActive: true,
      metadata: {
        role: 'admin',
      },
    },
  });

  console.log('✅ Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
