import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Clean existing data
  await prisma.recommendationClick.deleteMany();
  await prisma.pageView.deleteMany();
  await prisma.popularSearch.deleteMany();
  await prisma.searchAnalytics.deleteMany();
  await prisma.partRelation.deleteMany();
  await prisma.comparisonItem.deleteMany();
  await prisma.comparison.deleteMany();
  await prisma.review.deleteMany();
  await prisma.browseHistory.deleteMany();
  await prisma.stockAlert.deleteMany();
  await prisma.priceAlert.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.recentSearch.deleteMany();
  await prisma.savedSearch.deleteMany();
  await prisma.vendorOffer.deleteMany();
  await prisma.part.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.manufacturer.deleteMany();
  await prisma.category.deleteMany();

  console.log('Creating categories...');

  // Create categories
  const electronics = await prisma.category.create({
    data: {
      name: 'Electronics',
      slug: 'electronics',
      description: 'Electronic components and parts',
      icon: 'cpu',
      isActive: true,
    },
  });

  const resistors = await prisma.category.create({
    data: {
      name: 'Resistors',
      slug: 'resistors',
      description: 'Electrical resistors of all types',
      parentId: electronics.id,
      isActive: true,
    },
  });

  const capacitors = await prisma.category.create({
    data: {
      name: 'Capacitors',
      slug: 'capacitors',
      description: 'Capacitors for various applications',
      parentId: electronics.id,
      isActive: true,
    },
  });

  const industrial = await prisma.category.create({
    data: {
      name: 'Industrial',
      slug: 'industrial',
      description: 'Industrial equipment and parts',
      icon: 'factory',
      isActive: true,
    },
  });

  const motors = await prisma.category.create({
    data: {
      name: 'Motors',
      slug: 'motors',
      description: 'Electric motors and drives',
      parentId: industrial.id,
      isActive: true,
    },
  });

  const pumps = await prisma.category.create({
    data: {
      name: 'Pumps',
      slug: 'pumps',
      description: 'Pumps and pump accessories',
      parentId: industrial.id,
      isActive: true,
    },
  });

  const automotive = await prisma.category.create({
    data: {
      name: 'Automotive',
      slug: 'automotive',
      description: 'Automotive parts and accessories',
      icon: 'car',
      isActive: true,
    },
  });

  const hardware = await prisma.category.create({
    data: {
      name: 'Hardware',
      slug: 'hardware',
      description: 'Hardware and fasteners',
      icon: 'wrench',
      isActive: true,
    },
  });

  console.log('Creating manufacturers...');

  // Create manufacturers
  const siemens = await prisma.manufacturer.create({
    data: {
      name: 'Siemens',
      slug: 'siemens',
      description: 'Global technology company focused on industry, infrastructure, transport, and healthcare',
      website: 'https://www.siemens.com',
      country: 'Germany',
      isActive: true,
      isVerified: true,
    },
  });

  const bosch = await prisma.manufacturer.create({
    data: {
      name: 'Bosch',
      slug: 'bosch',
      description: 'Global supplier of technology and services',
      website: 'https://www.bosch.com',
      country: 'Germany',
      isActive: true,
      isVerified: true,
    },
  });

  const murata = await prisma.manufacturer.create({
    data: {
      name: 'Murata',
      slug: 'murata',
      description: 'Leading manufacturer of electronic components',
      website: 'https://www.murata.com',
      country: 'Japan',
      isActive: true,
      isVerified: true,
    },
  });

  const vishay = await prisma.manufacturer.create({
    data: {
      name: 'Vishay',
      slug: 'vishay',
      description: 'Global manufacturer of discrete semiconductors and passive components',
      website: 'https://www.vishay.com',
      country: 'USA',
      isActive: true,
      isVerified: true,
    },
  });

  const abb = await prisma.manufacturer.create({
    data: {
      name: 'ABB',
      slug: 'abb',
      description: 'Technology leader in electrification and automation',
      website: 'https://www.abb.com',
      country: 'Switzerland',
      isActive: true,
      isVerified: true,
    },
  });

  console.log('Creating vendors...');

  // Create vendors
  const techDist = await prisma.vendor.create({
    data: {
      name: 'TechDistributor Pro',
      slug: 'techdistributor-pro',
      description: 'Leading distributor of electronic components',
      website: 'https://example.com/techdist',
      contactEmail: 'sales@techdist.example.com',
      country: 'USA',
      averageRating: 4.7,
      totalReviews: 1250,
      isActive: true,
      isVerified: true,
    },
  });

  const industrialSupply = await prisma.vendor.create({
    data: {
      name: 'Industrial Supply Co',
      slug: 'industrial-supply-co',
      description: 'Your one-stop shop for industrial equipment',
      website: 'https://example.com/indsupply',
      contactEmail: 'info@indsupply.example.com',
      country: 'USA',
      averageRating: 4.5,
      totalReviews: 890,
      isActive: true,
      isVerified: true,
    },
  });

  const globalParts = await prisma.vendor.create({
    data: {
      name: 'Global Parts Express',
      slug: 'global-parts-express',
      description: 'Fast shipping worldwide',
      website: 'https://example.com/globalparts',
      contactEmail: 'support@globalparts.example.com',
      country: 'UK',
      averageRating: 4.3,
      totalReviews: 567,
      isActive: true,
      isVerified: true,
    },
  });

  console.log('Creating parts...');

  // Create parts
  const parts = [
    {
      sku: 'RES-10K-0805',
      name: '10K Ohm Resistor 0805 SMD',
      description: '10K Ohm resistor in 0805 surface mount package. Ideal for general purpose applications.',
      shortDescription: '10K Ohm 0805 SMD Resistor',
      categoryId: resistors.id,
      manufacturerId: vishay.id,
      specifications: JSON.stringify({
        Resistance: '10K Ohm',
        Tolerance: '±1%',
        'Package Size': '0805',
        'Power Rating': '0.125W',
        'Temperature Coefficient': '±100ppm/°C',
        'Operating Temperature': '-55°C to +155°C',
      }),
      certifications: JSON.stringify(['RoHS', 'AEC-Q200']),
      condition: 'new',
      status: 'active',
      slug: 'res-10k-0805-vishay',
    },
    {
      sku: 'CAP-100UF-16V',
      name: '100µF Electrolytic Capacitor 16V',
      description: 'High quality electrolytic capacitor with 100µF capacitance and 16V voltage rating.',
      shortDescription: '100µF 16V Electrolytic Capacitor',
      categoryId: capacitors.id,
      manufacturerId: murata.id,
      specifications: JSON.stringify({
        Capacitance: '100µF',
        'Voltage Rating': '16V',
        'ESR': '0.15Ω',
        'Ripple Current': '500mA',
        'Temperature Range': '-40°C to +105°C',
        'Diameter': '6.3mm',
        'Height': '11mm',
      }),
      certifications: JSON.stringify(['RoHS', 'UL']),
      condition: 'new',
      status: 'active',
      slug: 'cap-100uf-16v-murata',
    },
    {
      sku: 'MOT-3PH-5HP',
      name: '3-Phase AC Motor 5HP',
      description: 'Heavy-duty 3-phase AC motor with 5 horsepower output. Suitable for industrial applications.',
      shortDescription: '5HP 3-Phase AC Motor',
      categoryId: motors.id,
      manufacturerId: siemens.id,
      specifications: JSON.stringify({
        Power: '5 HP (3.7 kW)',
        Voltage: '380-480V',
        Frequency: '50/60 Hz',
        'Speed': '1750 RPM',
        'Frame Size': 'NEMA 184T',
        'Efficiency': 'IE3',
        'Protection': 'IP55',
        'Mounting': 'B3/B5',
      }),
      certifications: JSON.stringify(['CE', 'UL', 'CSA', 'IEC']),
      condition: 'new',
      status: 'active',
      slug: 'mot-3ph-5hp-siemens',
    },
    {
      sku: 'PMP-CENT-2HP',
      name: 'Centrifugal Pump 2HP',
      description: 'High-efficiency centrifugal pump for water and light industrial applications.',
      shortDescription: '2HP Centrifugal Water Pump',
      categoryId: pumps.id,
      manufacturerId: abb.id,
      specifications: JSON.stringify({
        Power: '2 HP (1.5 kW)',
        'Flow Rate': '150 GPM',
        'Head': '65 ft',
        'Inlet Size': '2"',
        'Outlet Size': '1.5"',
        'Material': 'Cast Iron',
        'Seal Type': 'Mechanical',
      }),
      certifications: JSON.stringify(['CE', 'ISO 9001']),
      condition: 'new',
      status: 'active',
      slug: 'pmp-cent-2hp-abb',
    },
    {
      sku: 'RES-1K-0603',
      name: '1K Ohm Resistor 0603 SMD',
      description: '1K Ohm precision resistor in compact 0603 package.',
      shortDescription: '1K Ohm 0603 SMD Resistor',
      categoryId: resistors.id,
      manufacturerId: vishay.id,
      specifications: JSON.stringify({
        Resistance: '1K Ohm',
        Tolerance: '±0.5%',
        'Package Size': '0603',
        'Power Rating': '0.1W',
      }),
      certifications: JSON.stringify(['RoHS']),
      condition: 'new',
      status: 'active',
      slug: 'res-1k-0603-vishay',
    },
    {
      sku: 'CAP-10UF-50V',
      name: '10µF Ceramic Capacitor 50V',
      description: 'Multi-layer ceramic capacitor with high capacitance in small package.',
      shortDescription: '10µF 50V MLCC Capacitor',
      categoryId: capacitors.id,
      manufacturerId: murata.id,
      specifications: JSON.stringify({
        Capacitance: '10µF',
        'Voltage Rating': '50V',
        'Dielectric': 'X5R',
        'Package': '1206',
      }),
      certifications: JSON.stringify(['RoHS', 'AEC-Q200']),
      condition: 'new',
      status: 'active',
      slug: 'cap-10uf-50v-murata',
    },
    {
      sku: 'MOT-BLDC-250W',
      name: 'Brushless DC Motor 250W',
      description: 'High-efficiency brushless DC motor for automation and robotics.',
      shortDescription: '250W BLDC Motor',
      categoryId: motors.id,
      manufacturerId: bosch.id,
      specifications: JSON.stringify({
        Power: '250W',
        Voltage: '24V DC',
        'Speed': '3000 RPM',
        'Torque': '0.8 Nm',
        'Efficiency': '>90%',
      }),
      certifications: JSON.stringify(['CE', 'RoHS']),
      condition: 'new',
      status: 'active',
      slug: 'mot-bldc-250w-bosch',
    },
    {
      sku: 'RES-4K7-1206',
      name: '4.7K Ohm Resistor 1206 SMD',
      description: '4.7K Ohm resistor in 1206 package with high power rating.',
      shortDescription: '4.7K Ohm 1206 SMD Resistor',
      categoryId: resistors.id,
      manufacturerId: vishay.id,
      specifications: JSON.stringify({
        Resistance: '4.7K Ohm',
        Tolerance: '±1%',
        'Package Size': '1206',
        'Power Rating': '0.25W',
      }),
      certifications: JSON.stringify(['RoHS']),
      condition: 'new',
      status: 'active',
      slug: 'res-4k7-1206-vishay',
    },
  ];

  const createdParts = [];
  for (const part of parts) {
    const created = await prisma.part.create({
      data: part,
    });
    createdParts.push(created);
  }

  console.log('Creating vendor offers...');

  // Create vendor offers for each part
  for (const part of createdParts) {
    // TechDistributor offer
    await prisma.vendorOffer.create({
      data: {
        vendorId: techDist.id,
        partId: part.id,
        price: Math.random() * 100 + 10, // Random price between 10 and 110
        currency: 'USD',
        stockStatus: Math.random() > 0.2 ? 'in_stock' : 'low_stock',
        stockQuantity: Math.floor(Math.random() * 1000),
        estimatedDelivery: '2-3 business days',
        isActive: true,
      },
    });

    // Industrial Supply offer (70% chance)
    if (Math.random() > 0.3) {
      await prisma.vendorOffer.create({
        data: {
          vendorId: industrialSupply.id,
          partId: part.id,
          price: Math.random() * 100 + 10,
          currency: 'USD',
          stockStatus: Math.random() > 0.3 ? 'in_stock' : 'out_of_stock',
          stockQuantity: Math.floor(Math.random() * 500),
          estimatedDelivery: '3-5 business days',
          isActive: true,
        },
      });
    }

    // Global Parts offer (50% chance)
    if (Math.random() > 0.5) {
      await prisma.vendorOffer.create({
        data: {
          vendorId: globalParts.id,
          partId: part.id,
          price: Math.random() * 100 + 10,
          currency: 'USD',
          stockStatus: 'in_stock',
          stockQuantity: Math.floor(Math.random() * 2000),
          estimatedDelivery: '5-7 business days',
          isActive: true,
        },
      });
    }
  }

  console.log('Creating popular searches...');

  // Create some popular searches
  const popularSearches = [
    'resistor',
    '10K ohm',
    'capacitor',
    'motor',
    'pump',
    'siemens',
    'vishay',
    'smd',
    '0805',
    'brushless motor',
  ];

  for (const query of popularSearches) {
    await prisma.popularSearch.create({
      data: {
        query,
        count: Math.floor(Math.random() * 1000) + 100,
      },
    });
  }

  console.log('✅ Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
