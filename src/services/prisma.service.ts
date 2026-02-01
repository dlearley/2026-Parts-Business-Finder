import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger';

class PrismaService {
  private static instance: PrismaClient;

  private constructor() {}

  public static getInstance(): PrismaClient {
    if (!PrismaService.instance) {
      PrismaService.instance = new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
      });

      // Handle graceful shutdown
      process.on('beforeExit', async () => {
        await PrismaService.instance.$disconnect();
      });
    }

    return PrismaService.instance;
  }
}

export const prisma = PrismaService.getInstance();

// Middleware for database query logging (development only)
if (process.env.NODE_ENV === 'development') {
  prisma.$use(async (params, next) => {
    const before = Date.now();
    const result = await next(params);
    const after = Date.now();
    logger.info(`DB Query: ${params.model}.${params.action}`, {
      duration: after - before,
    });
    return result;
  });
}

export default prisma;
