import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import sequelize from './config/database';
import appConfig from './config/app';
import redis from './config/redis';
import userRoutes from './routes/userRoutes';
import vehicleRoutes from './routes/vehicleRoutes';
import preferenceRoutes from './routes/preferenceRoutes';
import searchRoutes from './routes/searchRoutes';
import wishlistRoutes from './routes/wishlistRoutes';
import historyRoutes from './routes/historyRoutes';
import segmentRoutes from './routes/segmentRoutes';
import errorHandler from './middleware/errorHandler';
import notFoundHandler from './middleware/notFoundHandler';

dotenv.config();

const app = express();

// Database connection
sequelize.authenticate()
  .then(() => {
    console.log('Database connection established');
    if (process.env.NODE_ENV !== 'test') {
      sequelize.sync({ alter: true });
    }
  })
  .catch((error) => {
    console.error('Database connection error:', error);
  });

// Middleware
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
import rateLimiter from './middleware/rateLimiter';
app.use(rateLimiter);

// Routes
app.use(`${appConfig.apiPrefix}/users`, userRoutes);
app.use(`${appConfig.apiPrefix}/users/me/vehicles`, vehicleRoutes);
app.use(`${appConfig.apiPrefix}/users/me/preferences`, preferenceRoutes);
app.use(`${appConfig.apiPrefix}/users/me/saved-searches`, searchRoutes);
app.use(`${appConfig.apiPrefix}/users/me/wishlists`, wishlistRoutes);
app.use(`${appConfig.apiPrefix}/users/me/history`, historyRoutes);
app.use(`${appConfig.apiPrefix}/users/me/segment`, segmentRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = appConfig.port;
app.listen(PORT, () => {
  console.log(`Server running in ${appConfig.env} mode on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}${appConfig.apiPrefix}`);
});

export default app;