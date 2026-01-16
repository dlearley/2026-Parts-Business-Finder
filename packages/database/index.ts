/**
 * Database Package
 * Exports the Prisma client instance and utilities
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'info' },
    { emit: 'event', level: 'warn' },
  ],
});

// Log queries in development
if (process.env.NODE_ENV === 'development') {
  prisma.$on('query', (e) => {
    console.log('Query: ' + e.query);
    console.log('Duration: ' + e.duration + 'ms');
  });

  prisma.$on('error', (e) => {
    console.error('Database error: ', e.message);
  });
}

// Handle Prisma client errors
prisma.$on('error', (e) => {
  console.error('Prisma Client Error:', e.message);
});

// Log database connection events
prisma.$on('info', (e) => {
  console.log('Prisma Client Info:', e.message);
});

prisma.$on('warn', (e) => {
  console.warn('Prisma Client Warning:', e.message);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  console.log('Prisma client disconnected');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  console.log('Prisma client disconnected');
  process.exit(0);
});

// Log database connection status
(async () => {
  try {
    await prisma.$connect();
    console.log('✅ Database connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
})();

export { prisma };
export * from '@prisma/client';
