import express from 'express';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Environment configuration
const PORT = parseInt(process.env.PORT || '3000');
const NODE_ENV = process.env.NODE_ENV || 'development';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/pbf_dev';

// Database configuration
const dbConfig = {
  url: DATABASE_URL,
  poolSize: parseInt(process.env.DB_POOL_SIZE || '10'),
  idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
  connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '5000'),
  maxQueryTime: parseInt(process.env.DB_MAX_QUERY_TIME || '30000'),
  ssl: process.env.DB_SSL === 'true',
  logging: process.env.DB_LOGGING === 'true',
};

// Create Prisma client
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: dbConfig.url
    }
  },
  log: dbConfig.logging ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
});

export { prisma };
export { PORT, NODE_ENV, dbConfig };