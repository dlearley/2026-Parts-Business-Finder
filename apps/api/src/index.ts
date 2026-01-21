import { createApp } from './app';

const dataServiceUrl = process.env.DATA_SERVICE_URL || 'http://localhost:3001';
const port = process.env.PORT || 3000;

const app = createApp({ dataServiceUrl });

app.listen(port, () => {
  console.log(`API Gateway listening on port ${port}`);
  console.log(`Data Service URL: ${dataServiceUrl}`);
});

export { createApp };
