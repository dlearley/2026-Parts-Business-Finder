import dotenv from 'dotenv';

dotenv.config();

export default {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001'),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d'
  },
  rateLimiting: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
  },
  caching: {
    userProfileTTL: parseInt(process.env.USER_PROFILE_TTL || '1800'), // 30 minutes
    vehicleListTTL: parseInt(process.env.VEHICLE_LIST_TTL || '300') // 5 minutes
  }
};