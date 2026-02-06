import express from 'express';
import { metricsMiddleware } from './middleware/metrics.middleware';
import { loggingMiddleware } from './middleware/logging.middleware';
import { tracingMiddleware } from './middleware/tracing.middleware';
import { errorTrackingMiddleware } from './middleware/error-tracking.middleware';
import { register } from './services/metrics.service';
import { HealthController } from './controllers/health.controller';

const app = express();

app.use(express.json());

// Middlewares
app.use(metricsMiddleware);
app.use(loggingMiddleware);
app.use(tracingMiddleware);

// Health check endpoints
app.get('/health/live', HealthController.getLive);
app.get('/health/ready', HealthController.getReady);
app.get('/health', HealthController.getFull);

// Prometheus metrics endpoint
app.get('/metrics', (req, res, next) => {
  const auth = { user: process.env.PROMETHEUS_AUTH_USER || 'admin', pass: process.env.PROMETHEUS_AUTH_PASS || 'password' };
  const b64auth = (req.headers.authorization || '').split(' ')[1] || '';
  const [user, pass] = Buffer.from(b64auth, 'base64').toString().split(':');

  if (user && pass && user === auth.user && pass === auth.pass) {
    return next();
  }

  res.set('WWW-Authenticate', 'Basic realm="401"');
  res.status(401).send('Authentication required.');
}, async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (ex) {
    res.status(500).end(String(ex));
  }
});

// Sample route
app.get('/', (req, res) => {
  res.send('Parts Business Finder API');
});

// Error handling
app.use(errorTrackingMiddleware);

export default app;
