import './telemetry/tracer'; // Must be first
import app from './app';
import { logger } from './services/logger.service';

const port = process.env.PORT || 3000;

app.listen(port, () => {
  logger.info(`Server is running on port ${port}`);
});
