import { PrismaClient, UserRole, OrganizationTier, OrganizationStatus, BusinessIndustry, BusinessTier } from '@prisma/client';
import { hash } from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create sample organization
  const sampleOrg = await prisma.organization.create({
    data: {
      name: 'Sample Parts Corp',
      tier: OrganizationTier.PREMIUM,
      status: OrganizationStatus.ACTIVE,
      description: 'A sample organization for testing',
      website: 'https://sample-parts-corp.com',
      billingEmail: 'billing@sample-parts-corp.com',
      maxUsers: 50,
      maxApiCalls: 10000,
    },
  });

  // Create admin user
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@sample-parts-corp.com',
      passwordHash: await hash('admin123', 12),
      firstName: 'Admin',
      lastName: 'User',
      role: UserRole.ADMIN,
      emailVerifiedAt: new Date(),
      organizationId: sampleOrg.id,
    },
  });

  // Create regular user
  const regularUser = await prisma.user.create({
    data: {
      email: 'user@sample-parts-corp.com',
      passwordHash: await hash('user123', 12),
      firstName: 'Regular',
      lastName: 'User',
      role: UserRole.USER,
      emailVerifiedAt: new Date(),
      organizationId: sampleOrg.id,
    },
  });

  // Create sample businesses
  const business1 = await prisma.business.create({
    data: {
      name: 'Auto Parts Plus',
      industry: BusinessIndustry.AUTOMOTIVE,
      description: 'Leading automotive parts supplier',
      address: '123 Main St',
      city: 'Detroit',
      state: 'MI',
      country: 'USA',
      postalCode: '48201',
      phone: '+1-555-0123',
      email: 'contact@autopartsplus.com',
      website: 'https://autopartsplus.com',
      tier: BusinessTier.PREMIUM,
      isActive: true,
      isVerified: true,
      organizationId: sampleOrg.id,
      services: ['Engine Parts', 'Brake Systems', 'Electrical Components'],
      certifications: ['ISO 9001', 'TS 16949'],
    },
  });

  const business2 = await prisma.business.create({
    data: {
      name: 'AeroTech Components',
      industry: BusinessIndustry.AEROSPACE,
      description: 'High-precision aerospace components',
      address: '456 Aviation Blvd',
      city: 'Seattle',
      state: 'WA',
      country: 'USA',
      postalCode: '98101',
      phone: '+1-555-0456',
      email: 'info@aerotech.com',
      website: 'https://aerotech.com',
      tier: BusinessTier.ENTERPRISE,
      isActive: true,
      isVerified: true,
      organizationId: sampleOrg.id,
      services: ['Precision Machining', 'Composite Materials', 'Avionics'],
      certifications: ['AS9100', 'FAA Repair Station'],
    },
  });

  // Create sample parts
  const part1 = await prisma.part.create({
    data: {
      partNumber: 'AP-001-BRK',
      name: 'Premium Brake Pads Set',
      description: 'High-performance brake pads for passenger vehicles',
      category: 'Brake Systems',
      price: 89.99,
      stock: 150,
      minStock: 20,
      manufacturer: 'AutoParts Plus',
      supplier: 'AutoParts Plus',
      specifications: {
        material: 'Ceramic',
        compatible: ['Honda Civic 2018-2023', 'Toyota Corolla 2019-2023'],
        temperature: '-40°C to 400°C',
      },
      images: ['https://example.com/brake-pads.jpg'],
      tags: ['brake', 'pads', 'ceramic', 'honda', 'toyota'],
      searchText: 'brake pads ceramic honda toyota passenger vehicle',
    },
  });

  const part2 = await prisma.part.create({
    data: {
      partNumber: 'AT-002-ENG',
      name: 'Turbocharger Assembly',
      description: 'Complete turbocharger assembly for diesel engines',
      category: 'Engine Components',
      price: 1299.99,
      stock: 25,
      minStock: 5,
      manufacturer: 'AeroTech Components',
      supplier: 'AeroTech Components',
      specifications: {
        turboType: 'Variable Geometry',
        maxHP: 400,
        warranty: '3 years',
        emissions: 'EPA compliant',
      },
      images: ['https://example.com/turbocharger.jpg'],
      tags: ['turbo', 'diesel', 'engine', 'variable geometry'],
      searchText: 'turbocharger diesel engine variable geometry epa compliant',
    },
  });

  // Create API key
  await prisma.apiKey.create({
    data: {
      name: 'Production API Key',
      key: 'pk_live_51ABC123xyz789DEF456ghi012',
      organizationId: sampleOrg.id,
      rateLimit: 1000,
      isActive: true,
    },
  });

  // Create sample audit log
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      action: 'CREATE',
      resource: 'business',
      resourceId: business1.id,
      metadata: {
        ip: '192.168.1.100',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    },
  });

  console.log('✅ Database seeding completed successfully!');
  console.log('\n📊 Created:');
  console.log(`  - 1 Organization: ${sampleOrg.name}`);
  console.log(`  - 2 Users: ${adminUser.email}, ${regularUser.email}`);
  console.log(`  - 2 Businesses: ${business1.name}, ${business2.name}`);
  console.log(`  - 2 Parts: ${part1.name}, ${part2.name}`);
  console.log(`  - 1 API Key`);
  console.log(`  - 1 Audit Log`);
}

main()
  .catch((e) => {
    console.error('❌ Database seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });