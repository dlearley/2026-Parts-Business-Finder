import { createApp } from './app';
import { getEnv } from './config/env';

const env = getEnv();
const app = createApp(env);

app.listen(env.PORT, () => {
  process.stdout.write(`Server listening on :${env.PORT}\n`);
});
