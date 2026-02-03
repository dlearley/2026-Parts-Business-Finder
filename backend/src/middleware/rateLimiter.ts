import rateLimit from 'express-rate-limit';
import appConfig from '../config/app';

export default rateLimit({
  windowMs: appConfig.rateLimiting.windowMs,
  max: appConfig.rateLimiting.max,
  message: {
    error: 'Too many requests',
    message: 'Please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false
});