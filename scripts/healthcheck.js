#!/usr/bin/env node

/**
 * Health Check Script
 * Used by Docker health checks and Kubernetes liveness/readiness probes
 */

const http = require('http');

const HEALTH_HOST = process.env.HEALTH_HOST || 'localhost';
const HEALTH_PORT = process.env.HEALTH_PORT || process.env.PORT || '3000';
const LIVENESS_PATH = '/health/liveness';
const READINESS_PATH = '/health/readiness';
const TIMEOUT = 5000; // 5 seconds

function checkHealth(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: HEALTH_HOST,
      port: HEALTH_PORT,
      path: path,
      method: 'GET',
      timeout: TIMEOUT,
    };

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            const health = JSON.parse(data);
            if (health.status === 'healthy' || health.status === 'ok') {
              resolve(health);
            } else {
              reject(new Error(`Health check failed: status is ${health.status}`));
            }
          } catch (error) {
            resolve({ status: 'ok' });
          }
        } else {
          reject(new Error(`Health check failed with status ${res.statusCode}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Health check timeout'));
    });

    req.end();
  });
}

const healthPath = process.argv[2] === 'readiness' ? READINESS_PATH : LIVENESS_PATH;

checkHealth(healthPath)
  .then((health) => {
    console.log(`Health check passed: ${health.status}`);
    process.exit(0);
  })
  .catch((error) => {
    console.error(`Health check failed: ${error.message}`);
    process.exit(1);
  });
