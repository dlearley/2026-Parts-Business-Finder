import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { vendorRoutes } from './routes/vendorRoutes';
import { analyticsRoutes } from './routes/analyticsRoutes';
import { contractRoutes } from './routes/contractRoutes';
import { riskRoutes } from './routes/riskRoutes';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';
import { DatabaseService } from './services/database';
import { ScoringService } from './services/scoring';
import { RiskAssessmentService } from './services/riskAssessment';
import { startBackgroundJobs } from './jobs/backgroundJobs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP'
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(compression());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(limiter);

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/v1/vendors', vendorRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/contracts', contractRoutes);
app.use('/api/v1/risks', riskRoutes);

// Error handling
app.use(errorHandler);

// Initialize services
const initializeServices = async () => {
  try {
    const dbService = DatabaseService.getInstance();
    await dbService.connect();
    
    const scoringService = new ScoringService(dbService);
    await scoringService.initialize();
    
    const riskService = new RiskAssessmentService(dbService);
    await riskService.initialize();
    
    logger.info('All services initialized successfully');
    
    // Start background jobs
    startBackgroundJobs(scoringService, riskService);
    
  } catch (error) {
    logger.error('Failed to initialize services:', error);
    process.exit(1);
  }
};

// Start server
const server = app.listen(PORT, () => {
  logger.info(`Vendor Intelligence API server running on port ${PORT}`);
  initializeServices();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
  });
});

export default app;